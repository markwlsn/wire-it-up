#include <SPI.h>
#include <RF24.h>
RF24 radio(9, 10);
const byte here[6] = "00001", there[6] = "00002";
void setup() {
  Serial.begin(9600);
  Serial.println(radio.begin());
  radio.openWritingPipe(there);
  radio.openReadingPipe(1, here);
  char t[] = "Hello you";
  radio.stopListening();
  Serial.println(radio.write(&t, sizeof(t)));
  int n = -321;
  radio.write(&n, sizeof(n));
  radio.startListening();
}
void loop() { if (radio.available()) { char g[32]; radio.read(&g, 32); Serial.println(g); } }
