// Deja solo dígitos y quita el 57 de Colombia, para comparar "310 555 0101" con "+57 3105550101".
export function normalizarTelefono(tel: string): string {
  const d = tel.replace(/\D/g, '');
  return d.length === 12 && d.startsWith('57') ? d.slice(2) : d;
}
