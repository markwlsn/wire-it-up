#include <FastLED.h>
CRGB strip[8];
void setup() { FastLED.addLeds<WS2812B, 6, GRB>(strip, 8); fill_solid(strip, 8, CRGB(10, 20, 30)); strip[3] = CRGB::Red; FastLED.show(); }
void loop() {}
