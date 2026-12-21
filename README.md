# Pasapalabra con superTía Vanessa

Rosco de palabras para jugar en familia. App instalable (PWA) que funciona sin conexión.

## Cómo se juega
- Uno, dos o tres jugadores, cada uno con su rosco de 25 letras y su propio reloj.
- Al fallar o decir **PASAPALABRA**, el turno pasa al siguiente.
- Gana quien acierte más letras; si empatan, quien falle menos.

## Preguntas
- `preguntas.js`: 1725 preguntas (25 letras × 3 niveles × 20, más 3 por letra de oposiciones a Administrativo del Estado en el nivel 3, más 150 de Navidad: 2 por letra y nivel).
- Dentro de la app, **Mis preguntas** permite añadir preguntas propias (solo en ese dispositivo).
- Al añadir preguntas sube `BANCO_VERSION`; al cambiar archivos, sube `VERSION` en `sw.js`.

## Instalar
- Android (Chrome): menú → *Instalar aplicación*.
- iPhone/iPad (Safari): *Compartir* → *Añadir a pantalla de inicio*.

## Tipografías
Baloo 2 y DM Sans, con licencia SIL Open Font License (ver `fonts/`).

## Tema navideño
- Colores, nieve, luces y portada navideños; al terminar una partida sale un belén con «¡Feliz Navidad, Ángela, Daniel y Vanessa!!!».
- Para volver al tema normal: borrar el bloque «TEMA NAVIDEÑO» al final de `style.css`, la función `nevada` y `belenHTML()` de `app.js`, y subir `VERSION` en `sw.js`.
- Las preguntas de Navidad (tema `nav`) salen más a menudo: se regula con `PESO_NAV` en `app.js` (1 = igual que las demás).
