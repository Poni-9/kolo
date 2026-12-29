// Trak akordov: tisti, ki ga igraš zdaj, je velik, za njim so naslednji. Isti je pri notah, v vadnici in ob videu.
export function ribbon(E, names, i, more = 5) {
  const now = i < 0 ? '' : names[i], next = names.slice(i + 1, i + 1 + more); E.innerHTML = `<b></b>${next.map(() => '<span></span>').join('')}`; E.firstChild.textContent = now || '…'; next.forEach((t, j) => { E.children[j + 1].textContent = t; }); E.setAttribute('aria-label', (now ? 'Akord ' + now : 'Pred prvim akordom') + (next[0] ? ', naslednji ' + next[0] : ''));
}
