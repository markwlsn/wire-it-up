// For a Mega: PWM on all fifteen pins, interrupts, and text in flash memory
#include <avr/pgmspace.h>
const byte pw[15] = {2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 44, 45, 46};
const char far1[] PROGMEM = "far text";
volatile int hits[6];
void h0() { hits[0]++; } void h1() { hits[1]++; } void h2() { hits[2]++; } void h3() { hits[3]++; } void h4() { hits[4]++; } void h5() { hits[5]++; }
void setup() {
  Serial.begin(115200);
  for (byte i = 0; i < 15; i++) analogWrite(pw[i], 64);
  attachInterrupt(digitalPinToInterrupt(21), h2, FALLING); attachInterrupt(digitalPinToInterrupt(20), h3, FALLING); attachInterrupt(digitalPinToInterrupt(19), h4, FALLING); attachInterrupt(digitalPinToInterrupt(18), h5, FALLING);
  for (byte p = 18; p < 22; p++) pinMode(p, INPUT_PULLUP);
  pinMode(32, OUTPUT); pinMode(33, OUTPUT); pinMode(34, OUTPUT); pinMode(35, OUTPUT); for (byte p = 32; p < 36; p++) digitalWrite(p, HIGH);
  char b[12]; strcpy_P(b, far1); Serial.println(b);
}
void loop() {
  static int k = 0;
  if (k < 4) { for (byte j = 0; j <= k; j++) { digitalWrite(32 + k, LOW); delay(2); digitalWrite(32 + k, HIGH); delay(2); } k++; if (k == 4) { delay(5); for (byte i = 2; i < 6; i++) { Serial.print(hits[i]); Serial.print(' '); } Serial.println(); } }
}
