# AI pomocníci

## K čemu to je

Platforma má několik AI pomocníků. Lektorovi pomáhají připravit kurz: navrhnou moduly z nahraných podkladů, nakreslí obrázky, namluví podcast a sestaví myšlenkovou mapu. Studentovi odpovídá na otázky k látce AI mentor.

Pro všechny návštěvníky je tu navíc nápověda, chat nad touto wiki. Odpovídá na otázky, jak platforma funguje.

## Kdo co dělá

- **Lektor** generuje obsah svých kurzů: celý kurz, obrázky, podcast a myšlenkovou mapu modulu.
- **Garant** kurz schvaluje. Po schválení se obsah kurzu připraví pro AI mentora. Obsah cizích kurzů negeneruje.
- **Student** se ptá AI mentora v kurzu, do kterého je zapsaný.
- **Superadmin** může všechno, co lektor, i u cizích kurzů. Umí také ručně obnovit obsah wiki pro nápovědu.
- **Kdokoli**, i bez přihlášení, se může ptát nápovědy.

## Jak to funguje

### Generování kurzu

1. **Podklady.** Lektor založí kurz jako koncept a nahraje k němu podklady.
2. **Spuštění.** Lektor spustí generování. To běží na pozadí, takže stránku můžeš zavřít nebo obnovit a nic se nepřeruší.
3. **Průběh.** Generování má pět kroků. Po obnovení stránky se ukazatel průběhu sám znovu objeví.
4. **Výsledek.** AI vytvoří moduly se studijními texty a vstupními testy. Kurz pak lektor upraví a pošle ke schválení.
5. **Upozornění e-mailem.** Když generování skončí, ať už úspěchem, nebo chybou, přijde ti e-mail.

Když generování selže, kurz je ve stavu „selhal“ a jde ho spustit znovu.

### Obrázky

Lektor může nechat vygenerovat úvodní obrázek kurzu a obrázek ke každému modulu. Obrázek se tvoří podle obsahu kurzu nebo modulu. Úvodní obrázek kurzu se rovnou nastaví jako náhled kurzu. Nové generování starý obrázek nahradí.

### Podcast modulu

Z obsahu modulu vznikne krátký rozhovor dvou hlasů, moderátora a odborníka. Student si ho může pustit nebo stáhnout. K podcastu se uloží i přepis rozhovoru. Generování běží na pozadí jako u obrázků. Nové generování starý podcast nahradí.

### Myšlenková mapa

Z obsahu modulu vznikne přehledná mapa hlavních pojmů a jejich souvislostí. Vytvoří se hned, bez čekání na pozadí. Nové generování starou mapu nahradí.

### AI mentor

Student se v kurzu ptá na látku. Mentor odpovídá z obsahu kurzu, buď jen k aktuálnímu modulu, nebo k celému kurzu. Pamatuje si předchozí otázky v konverzaci, takže na ně jde navázat.

Mentor funguje jen ve schváleném kurzu, protože odpovídá z ověřeného obsahu. Funguje i v archivovaném kurzu, ať se k látce můžeš vrátit.

### Nápověda

Nápověda odpovídá z této wiki. Ptát se může kdokoli, i bez přihlášení.

## Proč to funguje takhle

- **Obsah se generuje jen u rozpracovaného kurzu.** Kurz odeslaný ke schválení nebo schválený se nemění. Garant tak schvaluje přesně to, co uvidí studenti.
- **Celý kurz jde generovat jen z konceptu nebo po selhání.** Nové generování by přepsalo práci, kterou už lektor do kurzu vložil.
- **Jedno generování naráz.** Když generování kurzu, obrázku nebo podcastu už běží, další kliknutí nic nového nespustí. Jen ukáže průběh toho běžícího.
- **Obsah kurzu generuje jen jeho autor.** Garant kurz posuzuje, ale do cizího obsahu nezasahuje.

## Co uvidí lektor

- Ukazatel průběhu u generování kurzu, obrázků a podcastu, i po obnovení stránky.
- Hotový obrázek, podcast a myšlenkovou mapu přímo v úpravách kurzu a modulu.
- Při chybě krátký popis toho, co se nepovedlo.

## Co uvidí student

- Obrázky, podcast a myšlenkovou mapu v modulu, pokud je lektor vytvořil.
- Okno AI mentora ve schváleném kurzu, do kterého je zapsaný.

## Časté otázky

- **Proč nejde kurz znovu vygenerovat?** Generovat jde jen kurz ve stavu koncept nebo selhal. Upravený kurz už jen ručně uprav.
- **Proč nejde vytvořit obrázek, podcast nebo myšlenkovou mapu?** Kurz není rozpracovaný, třeba čeká na schválení. Nebo modul ještě nemá studijní text.
- **Upravil jsem studijní text a podcast je pořád starý. Proč?** Podcast se sám nepřegeneruje. Po úpravě textu ho vygeneruj znovu.
- **Myšlenková mapa hlásí, že AI neodpověděla. Co s tím?** Zkus to prosím znovu za chvíli.
- **Generování kurzu selhalo. Co teď?** Kurz je ve stavu selhal a jde spustit znovu. Zkontroluj, že máš nahrané podklady.
- **Proč nevidím AI mentora?** Kurz není schválený, nebo v něm nejsi zapsaný. Zápis potřebuje i garant nebo lektor, který kurz nevytvořil.
- **Můžu generovat obsah k cizímu kurzu?** Ne. Generovat může jen autor kurzu a superadmin.

## Technické detaily

Endpointy, stavy, oprávnění a přesná pravidla jsou v [README](README.md).
