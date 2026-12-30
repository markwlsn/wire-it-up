/* A program that needs no Arduino library, for test/chip.js. It uses the hardware of the ATmega328P directly.
   Make chip.hex again with:
   avr-gcc -mmcu=atmega328p -DF_CPU=16000000UL -Os -o chip.elf chip.c && avr-objcopy -O ihex -R .eeprom chip.elf chip.hex */
#include <avr/interrupt.h>
#include <avr/io.h>
#include <util/delay.h>

static volatile unsigned char presses;
ISR(INT0_vect) { presses++; }

static void say(char c) {
  while (!(UCSR0A & 1 << UDRE0));
  UDR0 = c;
}
static void number(unsigned int n) {
  if (n > 9) number(n / 10);
  say('0' + n % 10);
}

int main(void) {
  UBRR0L = 103; /* 9600 baud */
  UCSR0B = 1 << TXEN0 | 1 << RXEN0;
  DDRB = 1 << PB5 | 1 << PB1;  /* D13 and D9 are outputs */
  PORTD = 1 << PD2;            /* D2 is pulled up */
  EICRA = 1 << ISC01;          /* an interrupt when D2 goes LOW */
  EIMSK = 1 << INT0;
  TCCR1A = 1 << COM1A1 | 1 << WGM10; /* D9: 25% of the time HIGH, 490 times a second */
  TCCR1B = 1 << CS11 | 1 << CS10;
  OCR1A = 64;
  ADMUX = 1 << REFS0; /* A0, against 5 V */
  ADCSRA = 1 << ADEN | 1 << ADSC | 7;
  while (ADCSRA & 1 << ADSC);
  number(ADC);
  say('\n');
  sei();
  for (;;) {
    PINB = 1 << PB5;
    _delay_ms(50);
    if (UCSR0A & 1 << RXC0) say(UDR0 + 1);
    if (presses) {
      say('p');
      presses = 0;
    }
  }
}
