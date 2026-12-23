import { Archivo } from 'next/font/google';

// Uma família só. O eixo de largura (`wdth`) é o que separa título de texto:
// condensado e pesado nos títulos, como nos cartazes de show colados na rua;
// largura normal em todo o resto.
export const archivo = Archivo({
  subsets: ['latin'],
  display: 'swap',
  axes: ['wdth'],
  variable: '--font-archivo',
});
