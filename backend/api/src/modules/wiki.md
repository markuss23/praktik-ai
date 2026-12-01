# Moduly

## K čemu to je

Modul je kapitola kurzu. Kurz se skládá z několika modulů a student jimi prochází jeden po druhém.

Každý modul má název, krátký popis a studijní text. K modulu patří i testy: vstupní test, procvičování a test modulu. Volitelně může mít podcast, obrázek a myšlenkovou mapu.

## Kdo co dělá

- **Lektor** vytváří, upravuje a maže moduly ve svých kurzech.
- **Garant** moduly cizích kurzů neupravuje. Může k nim psát zpětnou vazbu.
- **Superadmin** může moduly upravovat v jakémkoli kurzu.
- **Student** moduly prochází a učí se z nich.

## Jak to funguje

1. **Vytvoření.** Lektor modul přidá ručně, nebo ho navrhne AI při generování kurzu.
2. **Zařazení.** Každý modul musí mít aspoň jeden neurovědní princip, jednu kompetenci a jednu úroveň Bloomovy taxonomie. Podle nich platforma pozná, co modul rozvíjí. Z toho pak počítá profil kompetencí studenta.
3. **Obsah.** Lektor doplní studijní text a testy. Na požádání může AI vygenerovat podcast, obrázek a myšlenkovou mapu.
4. **Schválení.** Moduly jdou ke schválení spolu s celým kurzem.

Student prochází modul v tomto pořadí: studijní text, vstupní test, procvičování, test modulu.

## Co uvidí student

- Moduly kurzů, které jsou zveřejněné, nebo do kterých je zapsaný.
- Studijní text, testy a případně podcast ke stažení, obrázek a myšlenkovou mapu.
- Smazané moduly student nevidí.

## Proč to funguje takhle

- **Moduly jde měnit jen u kurzu v úpravách.** Schválený kurz už prošel kontrolou garanta. Přidání nebo změna modulu by kontrolu obešly.
- **Povinné zařazení do kompetencí.** Bez něj by platforma nevěděla, co student modulem získal.
- **Smazání modulu nesmaže výsledky studentů.** Jejich pokusy a historie zůstanou.

## Časté otázky

- **Proč nejde modul přidat nebo upravit?** Kurz čeká na schválení, je schválený, nebo archivovaný. Upravovat jde jen kurz ve fázi konceptu nebo úprav.
- **Proč nejde modul uložit?** Kurz už má modul se stejným názvem. Název musí být v rámci kurzu jedinečný. Nebo chybí neurovědní princip, kompetence či úroveň Bloomovy taxonomie.
- **Jak dlouhý může být název a popis?** Název až 200 znaků, popis až 255 znaků.
- **Jde změnit pořadí modulů?** Ne. Moduly se řadí podle toho, kdy vznikly.
- **Jde přesunout modul do jiného kurzu?** Ne. Modul patří natrvalo do kurzu, ve kterém vznikl.
- **Jde upravit myšlenkovou mapu?** Ne, jde ji jen vygenerovat znovu. Stejně tak podcast.
- **Co se stane při smazání modulu?** Zmizí jeho studijní text a testy. Výsledky studentů zůstanou.

## Technické detaily

Endpointy, oprávnění a přesná pravidla jsou v [README](README.md).
