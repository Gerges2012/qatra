// Qatra ESP32: reads flow + wet sensors, decides leaks, drives the valve, talks to the app over MQTT.
// Library needed: "PubSubClient" (Nick O'Leary). Board: ESP32 Dev Module.
#include <WiFi.h>
#include <PubSubClient.h>

const char* WIFI_SSID   = "YOUR_WIFI";
const char* WIFI_PASS   = "YOUR_PASSWORD";
const char* DEVICE_CODE = "PASTE_CODE_FROM_APP";   // same code shown in the app's Sensors tab
const char* BROKER      = "broker.hivemq.com";
const bool  CLOSE_ON_HIGH = true;                  // relay level that CLOSES the water (depends on your valve wiring)

// Flow sensors YF-S201 (main, kitchen, bath, washer). Their signal is 5V: use a 2k/3.3k divider to each pin!
const int FLOW_PIN[4] = {34, 35, 32, 33};
const int WET_PIN[3]  = {25, 26, 27};   // kitchen, bath, washer (HIGH = wet)
const int QUIET_PIN = 14;               // switch to GND = quiet time (family asleep)
const int BTN_PIN = 13;                 // red button to GND = close/open water
const int RELAY_PIN = 23, LED_OK = 18, LED_LEAK = 19, LED_CLOSED = 5, BUZ = 4;
const float MIN_FLOW = 0.3;             // L/min counted as "flowing"
const int AUTO_CLOSE_SEC = 15;

volatile uint32_t pc[4];
void IRAM_ATTR i0(){pc[0]++;} void IRAM_ATTR i1(){pc[1]++;} void IRAM_ATTR i2(){pc[2]++;} void IRAM_ATTR i3(){pc[3]++;}

WiFiClient wc; PubSubClient mq(wc);
String tState, tCmd;
bool closed = false; float total = 0; int leakSecs = 0; unsigned long t0 = 0, tRetry = 0, tBtn = 0; bool lastBtn = HIGH;

void setValve(bool c){ closed = c; digitalWrite(RELAY_PIN, (c == CLOSE_ON_HIGH) ? HIGH : LOW); }

void onMsg(char* topic, byte* p, unsigned int n){
  String m; for(unsigned i=0;i<n;i++) m += (char)p[i];
  if(m == "close") setValve(true); else if(m == "open"){ setValve(false); leakSecs = 0; }
}

void tick(){
  float f[4]; uint32_t c[4];
  noInterrupts(); for(int i=0;i<4;i++){ c[i]=pc[i]; pc[i]=0; } interrupts();
  for(int i=0;i<4;i++) f[i] = c[i] / 7.5f;        // pulses per second / 7.5 = L/min
  total += f[0] / 60.0f;
  bool wet[3]; bool anyWet = false;
  for(int i=0;i<3;i++){ wet[i] = digitalRead(WET_PIN[i]); anyWet |= wet[i]; }
  bool quiet = (digitalRead(QUIET_PIN) == LOW);
  bool hidden = false, branches = false;
  for(int i=0;i<3;i++){ if(f[i+1] > MIN_FLOW){ branches = true; if(quiet && !wet[i]) hidden = true; } }
  bool mainLeak = (f[0] > MIN_FLOW && !branches);
  bool leak = anyWet || hidden || mainLeak;
  leakSecs = leak ? leakSecs + 1 : 0;
  if(leakSecs >= AUTO_CLOSE_SEC && !closed) setValve(true);
  digitalWrite(LED_OK, !leak && !closed); digitalWrite(LED_LEAK, leak); digitalWrite(LED_CLOSED, closed);
  digitalWrite(BUZ, leak && !closed && (millis()/1000) % 2 == 0);
  if(mq.connected()){
    char b[200];
    snprintf(b, sizeof b, "{\"main\":%.1f,\"kitchen\":%.1f,\"bath\":%.1f,\"wash\":%.1f,\"wet\":[%d,%d,%d],\"quiet\":%d,\"valve\":\"%s\",\"L_total\":%.2f}",
      f[0], f[1], f[2], f[3], wet[0], wet[1], wet[2], quiet, closed ? "closed" : "open", total);
    mq.publish(tState.c_str(), b);
  }
}

void setup(){
  Serial.begin(115200);
  for(int i=0;i<4;i++) pinMode(FLOW_PIN[i], INPUT);
  for(int i=0;i<3;i++) pinMode(WET_PIN[i], INPUT_PULLDOWN);
  pinMode(QUIET_PIN, INPUT_PULLUP); pinMode(BTN_PIN, INPUT_PULLUP);
  pinMode(RELAY_PIN, OUTPUT); pinMode(LED_OK, OUTPUT); pinMode(LED_LEAK, OUTPUT); pinMode(LED_CLOSED, OUTPUT); pinMode(BUZ, OUTPUT);
  attachInterrupt(FLOW_PIN[0], i0, RISING); attachInterrupt(FLOW_PIN[1], i1, RISING);
  attachInterrupt(FLOW_PIN[2], i2, RISING); attachInterrupt(FLOW_PIN[3], i3, RISING);
  setValve(false);
  tState = String("qatra/") + DEVICE_CODE + "/state"; tCmd = String("qatra/") + DEVICE_CODE + "/cmd";
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  mq.setServer(BROKER, 1883); mq.setCallback(onMsg);
}

void loop(){
  if(WiFi.status() == WL_CONNECTED && !mq.connected() && millis() - tRetry > 5000){
    tRetry = millis();
    if(mq.connect((String("qatra-esp-") + DEVICE_CODE).c_str())) mq.subscribe(tCmd.c_str());
  }
  mq.loop();
  bool b = digitalRead(BTN_PIN);
  if(b == LOW && lastBtn == HIGH && millis() - tBtn > 250){ tBtn = millis(); setValve(!closed); if(!closed) leakSecs = 0; }
  lastBtn = b;
  if(millis() - t0 >= 1000){ t0 += 1000; tick(); }
}
