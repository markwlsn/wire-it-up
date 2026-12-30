/* The same idea as chip.c for the ATmega2560, on hardware that only the bigger chip has. Make mega.hex again with:
   avr-gcc -mmcu=atmega2560 -DF_CPU=16000000UL -Os -o mega.elf mega.c && avr-objcopy -O ihex -R .eeprom mega.elf mega.hex */
#include <avr/interrupt.h>
#include <avr/io.h>
#include <util/delay.h>

static volatile unsigned char falls;
ISR(INT0_vect) { falls++; }

static void say(char c) {
  while (!(UCSR0A & 1 << UDRE0));
  UDR0 = c;
}
static void number(unsigned int n) {
  if (n > 9) number(n / 10);
  say('0' + n % 10);
}

int main(void) {
  UBRR0L = UBRR1L = 103; /* 9600 baud */
  UCSR0B = 1 << TXEN0;
  UCSR1B = 1 << TXEN1 | 1 << RXEN1; /* pins 18 and 19 */
  DDRL = 1 << PL5 | 1 << PL0;       /* D44 and D49 are outputs */
  DDRB = 1 << PB7;                  /* D13 */
  TCCR5A = 1 << COM5C1 | 1 << WGM50; /* D44: 25% of the time HIGH */
  TCCR5B = 1 << CS51 | 1 << CS50;
  OCR5C = 64;
  ADMUX = 1 << REFS0; /* A9, against 5 V */
  ADCSRB = 1 << MUX5;
  ADMUX |= 1;
  ADCSRA = 1 << ADEN | 1 << ADSC | 7;
  while (ADCSRA & 1 << ADSC);
  number(ADC);
  say('\n');
  EICRA = 1 << ISC01; /* an interrupt when D21 goes LOW. It is wired to D49 */
  EIMSK = 1 << INT0;
  sei();
  for (unsigned char i = 0; i < 10; i++) {
    PINL = 1 << PL0;
    _delay_ms(1);
  }
  number(falls);
  UDR1 = 'U'; /* D18 is wired to D19 */
  _delay_ms(5);
  if (UCSR1A & 1 << RXC1) say(UDR1);
  for (;;) {
    PINB = 1 << PB7;
    PINL = 1 << PL0;
    _delay_ms(50);
  }
}
