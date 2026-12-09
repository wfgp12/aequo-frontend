import { chartColors } from '@/lib/utils/theme';

describe('coloresDeGrafica', () => {
  it('CA-RF17-09 devuelve los colores del modo claro y del oscuro', () => {
    expect(chartColors('light')).toEqual({
      accent: '#FFD300',
      secondaryText: '#757B81',
      lines: '#E3E4E6',
      background: '#FFFFFF',
      series: ['#FFD300', '#262B32', '#757B81'],
    });
    expect(chartColors('dark')).toEqual({
      accent: '#FFD300',
      secondaryText: '#A6A9AE',
      lines: '#262B32',
      background: '#090C11',
      series: ['#FFD300', '#FFFFFF', '#757B81'],
    });
  });

  it('CA-RF17-10 sin modo definido usa los colores del modo claro', () => {
    expect(chartColors(null)).toEqual(chartColors('light'));
    expect(chartColors(undefined)).toEqual(chartColors('light'));
  });
});
