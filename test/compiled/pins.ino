#include <Servo.h>
Servo a, b;
volatile int hits = 0;
void hit() { hits++; }
void setup() {
  Serial.begin(9600);
  pinMode(2, INPUT_PULLUP);
  pinMode(5, OUTPUT);
  attachInterrupt(digitalPinToInterrupt(2), hit, FALLING);
  a.attach(9);
  b.attach(10);
  a.write(45);
  b.write(150);
  analogWrite(5, 64);
  tone(8, 440);
  Serial.println(analogRead(A0));
}
void loop() {
  if (Serial.available() > 1) {
    int n = Serial.parseInt();
    if (n) { Serial.print("got "); Serial.println(n * 2); }
  }
  static int was = 0;
  if (hits != was) { was = hits; Serial.print("hit "); Serial.println(was); }
}
