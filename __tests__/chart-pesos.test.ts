import { pesosLabel } from '@/components/charts/use-chart-theme';

// Formato de pesos de las gráficas con negativos (criterios/03-reportes-evolucion.md, CA-RF19-29)
describe('pesos (formato de las gráficas)', () => {
  it('CA-RF19-29 escribe los negativos con el signo menos antes del signo de pesos', () => {
    expect(pesosLabel(-1500000)).toBe('-$1.500.000');
    expect(pesosLabel(-250000.6)).toBe('-$250.001');
    expect(pesosLabel(-1234.6)).toBe('-$1.235');
    expect(pesosLabel(-250000)).toBe('-$250.000');
  });

  it('CA-RF19-29 un valor que se redondea a cero no lleva signo', () => {
    expect(pesosLabel(-0.4)).toBe('$0');
    expect(pesosLabel(0)).toBe('$0');
  });

  it('CA-RF19-29 los positivos siguen igual', () => {
    expect(pesosLabel(1200000)).toBe('$1.200.000');
    expect(pesosLabel(1234.6)).toBe('$1.235');
    expect(pesosLabel(500)).toBe('$500');
  });
});
