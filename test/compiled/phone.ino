#include <SoftwareSerial.h>
SoftwareSerial phone(2, 3);
void setup() { Serial.begin(115200); phone.begin(9600); phone.println("Ready"); }
void loop() { if (phone.available()) { char c = phone.read(); Serial.write(c); phone.write(c + 1); } }
