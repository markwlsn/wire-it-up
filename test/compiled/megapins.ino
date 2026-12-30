// For a Mega: analog pins, EEPROM, high pin numbers and all four serial ports
#include <EEPROM.h>
void setup() {
  Serial.begin(9600); Serial1.begin(9600); Serial2.begin(9600); Serial3.begin(9600);
  Serial.print("A0 "); Serial.println(analogRead(A0)); Serial.print("A9 "); Serial.println(analogRead(A9)); Serial.print("A15 "); Serial.println(analogRead(A15));
  EEPROM.write(4000, 77); Serial.print("EE "); Serial.print(EEPROM.read(4000)); Serial.print(" "); Serial.println(EEPROM.length());
  pinMode(22, OUTPUT); pinMode(53, OUTPUT); pinMode(49, OUTPUT); digitalWrite(22, HIGH); digitalWrite(49, HIGH);
  pinMode(30, INPUT_PULLUP); Serial.print("in "); Serial.print(digitalRead(30)); Serial.print(digitalRead(31)); Serial.println(digitalRead(A8));
  Serial1.println("one"); Serial2.println("two"); Serial3.println("three");
  Serial.println(sizeof(int));
}
unsigned long t = 0; int n = 0;
void loop() {
  if (Serial1.available()) { Serial.print("got1 "); Serial.println(Serial1.readStringUntil('\n')); }
  if (Serial2.available()) { Serial.print("got2 "); Serial.println(Serial2.readStringUntil('\n')); }
  if (Serial3.available()) { Serial.print("got3 "); Serial.println(Serial3.readStringUntil('\n')); }
  if (millis() - t >= 100) { t += 100; digitalWrite(13, n & 1); if (++n == 5) { Serial.print("ms "); Serial.println(millis()); } }
}
