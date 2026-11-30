# Soaring Symbols for draw.io

[draw.io](https://www.drawio.com) (diagrams.net) libraries of the [Soaring Symbols](https://github.com/soaring-symbols/soaring-symbols) airline logos, icons and tails, and the marks of airline alliances.

> [!IMPORTANT]
> The airline marks are trademarks of their owners, are not covered by this project's license, and may need their owner's permission to use: read the package's [Disclaimer](https://github.com/soaring-symbols/soaring-symbols/blob/main/DISCLAIMER.md) first.

## Libraries

| Library                                      | File                | Holds                                                   |
| :------------------------------------------- | :------------------ | :------------------------------------------------------ |
| Soaring Symbols / Airline Icons              | `icons.xml`         | Every airline's icon                                    |
| Soaring Symbols / Airline Logos              | `logos.xml`         | Every airline's logo, and stacked logo where it has one |
| Soaring Symbols / Airline Tails              | `tails.xml`         | Every tail                                              |
| Soaring Symbols / Alliances                  | `alliances.xml`     | The alliance marks                                      |
| Soaring Symbols / Airline Icons (Mono), etc. | `icons-mono.xml`, … | The monochrome version of each, which you can recolor   |

Each entry is titled with the airline's name. Once a library is open, draw.io's shape search finds an airline by its name, IATA or ICAO code (`VN`, `HVN`), shorter name (SWISS) or former name.

## Usage

### app.diagrams.net

Choose **File > Open Library from > URL** and paste one of these:

```text
https://cdn.jsdelivr.net/npm/@soaring-symbols/drawio@0.6/dist/icons.xml
https://cdn.jsdelivr.net/npm/@soaring-symbols/drawio@0.6/dist/logos.xml
https://cdn.jsdelivr.net/npm/@soaring-symbols/drawio@0.6/dist/tails.xml
https://cdn.jsdelivr.net/npm/@soaring-symbols/drawio@0.6/dist/alliances.xml
```

For the mono libraries, add `-mono` before `.xml` (`icons-mono.xml`). Or open the four color libraries at once with [this link](https://app.diagrams.net/?clibs=Uhttps://cdn.jsdelivr.net/npm/@soaring-symbols/drawio@0.6/dist/icons.xml;Uhttps://cdn.jsdelivr.net/npm/@soaring-symbols/drawio@0.6/dist/logos.xml;Uhttps://cdn.jsdelivr.net/npm/@soaring-symbols/drawio@0.6/dist/tails.xml;Uhttps://cdn.jsdelivr.net/npm/@soaring-symbols/drawio@0.6/dist/alliances.xml).

### draw.io desktop

Download a library from one of the links above and open it with **File > Open Library**.

### Mono marks

The mono libraries hold every monochrome mark, black in draw.io's light mode and white in its dark mode. Select one and change **Fill** in the Style panel to paint it any color, with a color of its own for dark mode under **Advanced**.

### Versions

Each release is built from the [soaring-symbols](https://www.npmjs.com/package/soaring-symbols) release of the same version and published with it (`@soaring-symbols/drawio@0.6.2` holds the marks of `soaring-symbols@0.6.2`). The links above follow the release line, so each new release reaches them; for files that never change, link an exact release (`@soaring-symbols/drawio@0.6.2`). Every mark is embedded in the library, so a diagram keeps a mark as it was when it was added, offline and after later releases.

## Development

The libraries live in the [soaring-symbols](https://github.com/soaring-symbols/soaring-symbols) repository, built from its own `dist/`. From its root:

```bash
npm install
npm run build
npm test --workspace packages/drawio
```

`npm run build --workspace packages/drawio` rebuilds the libraries into `packages/drawio/dist/` alone. Each soaring-symbols release publishes them under its own version (see its `docs/RELEASING.md`).

## License

The code is [MIT](LICENSE). The airline marks are trademarks of their owners; read the package's [Disclaimer](https://github.com/soaring-symbols/soaring-symbols/blob/main/DISCLAIMER.md) before using them.
