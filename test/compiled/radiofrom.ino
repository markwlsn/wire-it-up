#include <SPI.h>
#include <RF24.h>
RF24 radio(9, 10);
struct Pack { int n; float v; } p;
void setup() { Serial.begin(9600); radio.begin(); radio.openReadingPipe(1, 0xF0F0F0F0E1LL); radio.startListening(); }
void loop() { if (radio.available()) { radio.read(&p, sizeof(p)); Serial.print(p.n); Serial.print(' '); Serial.println(p.v); } }
