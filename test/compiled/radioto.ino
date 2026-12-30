#include <SPI.h>
#include <RF24.h>
RF24 radio(9, 10);
struct Pack { int n; float v; } p = {7, 2.5};
void setup() { radio.begin(); radio.openWritingPipe(0xF0F0F0F0E1LL); radio.stopListening(); }
void loop() { radio.write(&p, sizeof(p)); p.n++; p.v *= 2; delay(200); }
