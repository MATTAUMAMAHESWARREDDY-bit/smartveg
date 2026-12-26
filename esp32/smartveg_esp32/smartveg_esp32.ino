#include <WiFi.h>
#include <WiFiUdp.h>
#include <HTTPClient.h>
#include "DHT.h"
#include "secrets.h"

// Wi-Fi credentials loaded from Git-ignored secrets.h
const char* ssid = WIFI_SSID;
const char* password = WIFI_PASSWORD;

// UDP discovery settings
const uint16_t UDP_DISCOVERY_PORT   = 4210;
const uint16_t UDP_LOCAL_PORT       = 4211;
const char*    UDP_DISCOVERY_MSG    = "SMARTVEG_DISCOVER";
const char*    EXPECTED_SERVER_NAME = "SMARTVEG_SERVER";
const char*    API_PATH             = "/api/closed-container/sensor-data";

// Dynamically discovered backend details (no hardcoded IP)
String serverIP = "";
int serverPort = 0;
String serverURL = "";
bool backendDiscovered = false;

// Sensor pins (preserved)
#define MQ135_PIN 34
#define DHT_PIN 4
#define DHT_TYPE DHT22

DHT dht(DHT_PIN, DHT_TYPE);
WiFiUDP udp;

// Timers (preserved 2-minute interval)
unsigned long previousMillis = 0;
const unsigned long interval = 120000;          // 120 seconds (2 minutes)
unsigned long lastDiscoveryMillis = 0;
const unsigned long discoveryRetryInterval = 5000; // 5 seconds
const unsigned long discoveryWaitMs = 1500;
bool firstReadingSent = false;

// Safe JSON field extraction helpers (no external JSON library required)
String extractJsonString(const String& json, const char* key) {
  String pattern = String("\"") + key + "\"";
  int keyPos = json.indexOf(pattern);
  if (keyPos < 0) return "";

  int colonPos = json.indexOf(':', keyPos + pattern.length());
  if (colonPos < 0) return "";

  int firstQuote = json.indexOf('"', colonPos + 1);
  if (firstQuote < 0) return "";

  int secondQuote = json.indexOf('"', firstQuote + 1);
  if (secondQuote < 0) return "";

  return json.substring(firstQuote + 1, secondQuote);
}

int extractJsonInt(const String& json, const char* key) {
  String pattern = String("\"") + key + "\"";
  int keyPos = json.indexOf(pattern);
  if (keyPos < 0) return -1;

  int colonPos = json.indexOf(':', keyPos + pattern.length());
  if (colonPos < 0) return -1;

  int start = colonPos + 1;
  while (start < (int)json.length() &&
         (json[start] == ' ' || json[start] == '\t' || json[start] == '\r' || json[start] == '\n')) {
    start++;
  }

  int end = start;
  while (end < (int)json.length() && isDigit(json[end])) {
    end++;
  }

  if (end == start) return -1;
  return json.substring(start, end).toInt();
}

void resetDiscovery() {
  backendDiscovered = false;
  serverIP = "";
  serverPort = 0;
  serverURL = "";
}

IPAddress getSubnetBroadcast() {
  IPAddress local = WiFi.localIP();
  IPAddress mask = WiFi.subnetMask();
  IPAddress bcast;
  for (int i = 0; i < 4; i++) {
    bcast[i] = local[i] | (~mask[i]);
  }
  return bcast;
}

void connectToWiFi() {
  resetDiscovery();
  WiFi.mode(WIFI_STA);
  WiFi.begin(ssid, password);
  Serial.print("Connecting to Wi-Fi");

  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }

  Serial.println("\nWi-Fi Connected!");
  Serial.print("ESP32 IP: ");
  Serial.println(WiFi.localIP());

  udp.stop();
  udp.begin(UDP_LOCAL_PORT);
}

bool discoverBackend() {
  Serial.println("\nSearching for SmartVeg backend...");

  IPAddress subnetBroadcast = getSubnetBroadcast();
  udp.beginPacket(subnetBroadcast, UDP_DISCOVERY_PORT);
  udp.write(reinterpret_cast<const uint8_t*>(UDP_DISCOVERY_MSG), strlen(UDP_DISCOVERY_MSG));
  udp.endPacket();

  // Also broadcast to 255.255.255.255 for compatibility across routers/hotspots
  udp.beginPacket(IPAddress(255, 255, 255, 255), UDP_DISCOVERY_PORT);
  udp.write(reinterpret_cast<const uint8_t*>(UDP_DISCOVERY_MSG), strlen(UDP_DISCOVERY_MSG));
  udp.endPacket();

  Serial.println("UDP discovery request sent");

  unsigned long startWait = millis();
  while (millis() - startWait < discoveryWaitMs) {
    int packetSize = udp.parsePacket();
    if (packetSize > 0) {
      char buffer[256];
      int len = udp.read(buffer, sizeof(buffer) - 1);
      if (len > 0) {
        buffer[len] = '\0';
        String response = String(buffer);
        response.trim();

        String name = extractJsonString(response, "name");
        String ip = extractJsonString(response, "ip");
        int port = extractJsonInt(response, "port");

        IPAddress checkIp;
        if (name == EXPECTED_SERVER_NAME && checkIp.fromString(ip) && port > 0 && port <= 65535) {
          serverIP = ip;
          serverPort = port;
          serverURL = String("http://") + serverIP + ":" + String(serverPort) + API_PATH;
          backendDiscovered = true;

          Serial.print("Backend discovered: ");
          Serial.println(serverIP);
          Serial.print("Backend port: ");
          Serial.println(serverPort);
          Serial.print("API URL: ");
          Serial.println(serverURL);
          return true;
        } else {
          Serial.print("Invalid UDP discovery response ignored: ");
          Serial.println(response);
        }
      }
    }
    delay(20);
  }

  Serial.println("Backend not found. Retrying in 5 seconds...");
  return false;
}

bool sendSensorData() {
  int gasValue = analogRead(MQ135_PIN);
  float temperature = dht.readTemperature();
  float humidity = dht.readHumidity();

  if (isnan(temperature) || isnan(humidity)) {
    Serial.println("DHT22 reading failed!");
    return false;
  }

  Serial.println("\n--- SmartVeg Sensor Data ---");

  Serial.print("Gas ADC: ");
  Serial.println(gasValue);

  Serial.print("Temperature: ");
  Serial.println(temperature);

  Serial.print("Humidity: ");
  Serial.println(humidity);

  HTTPClient http;
  http.setTimeout(5000);

  if (!http.begin(serverURL)) {
    Serial.println("HTTP begin failed!");
    return false;
  }

  http.addHeader("Content-Type", "application/json");

  String payload = "{";
  payload += "\"device_id\":\"SmartVeg_ESP32\",";
  payload += "\"gas\":" + String(gasValue) + ",";
  payload += "\"temperature\":" + String(temperature, 1) + ",";
  payload += "\"humidity\":" + String(humidity, 1);
  payload += "}";

  Serial.println("Sending data...");

  int responseCode = http.POST(payload);

  Serial.print("HTTP Response Code: ");
  Serial.println(responseCode);

  bool success = false;
  if (responseCode > 0) {
    Serial.println("Backend Response:");
    Serial.println(http.getString());
    success = (responseCode >= 200 && responseCode < 300);
  } else {
    Serial.println("Data transmission failed!");
    Serial.println(http.errorToString(responseCode));
  }

  http.end();
  return success;
}

void setup() {
  Serial.begin(115200);
  dht.begin();

  connectToWiFi();
  discoverBackend();
  lastDiscoveryMillis = millis();
}

void loop() {
  if (WiFi.status() != WL_CONNECTED) {
    Serial.println("Wi-Fi disconnected. Reconnecting...");
    connectToWiFi();
    discoverBackend();
    lastDiscoveryMillis = millis();
    return;
  }

  // Retry UDP discovery every 5 seconds until backend is found
  if (!backendDiscovered) {
    if (millis() - lastDiscoveryMillis >= discoveryRetryInterval) {
      lastDiscoveryMillis = millis();
      discoverBackend();
    }
    return;
  }

  // Send first reading right after discovery, then every 120000 ms
  if (!firstReadingSent || (millis() - previousMillis >= interval)) {
    previousMillis = millis();
    bool ok = sendSensorData();
    if (ok) {
      firstReadingSent = true;
    } else {
      Serial.println("Rediscovering backend after transmission failure...");
      resetDiscovery();
      if (discoverBackend()) {
        // Retry immediately with newly discovered backend
        if (sendSensorData()) {
          firstReadingSent = true;
          previousMillis = millis();
        }
      }
      lastDiscoveryMillis = millis();
    }
  }
}
