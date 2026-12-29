# Thoda Kam design

**Thesis.** Haggling already has a look in India: a price on a bill slip, struck out, with a lower one written under it. Every call is a slip from a carbon bill book and the price falls on it while the shop talks.

- **Job of the screen:** see which shop will do it, for how much, and when.
- **Shell:** one input box in the middle, and a sidebar that is a bahi khata, the red cloth account book with white running stitch that shops keep. Errands are its pages; the shops called sit under each errand, one conversation each.
- **Results:** a sentence first, then one block per call, green for agreed and red for not, then who is coming and what each shop said.
- **Type:** Anek (Latin plus nine Indian scripts from one family, Google Fonts through next/font). Kalam, a handwriting face, only for prices written on slips. Scale 14 / 16 / 20 / 28 / 44.
- **Colour:** counter #e4eaf0, ink #1b2a63, serial red #a81e2b, slips white #ffffff, pink #fbe3e7, yellow #fbf0c2 (the three copies in a carbon book). Green #17693f answers and confirms. Red #a81e2b also declines.
- **Space:** 4px base. Slips have square corners because paper does. Buttons and inputs radius 8.
- **Motion:** a strike is drawn through the old price in 220ms, then the new one appears. Nothing else moves. Off under reduced motion.
