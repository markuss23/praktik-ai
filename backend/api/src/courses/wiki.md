# Kurzy

## K čemu to je

Kurz je základní jednotka výuky na platformě. Lektor ho připraví, garant ho zkontroluje a schválí, a teprve potom ho lektor zveřejní studentům v katalogu.

Kurz se skládá z modulů. Každý modul má studijní text a testy: vstupní test, procvičování a test modulu. Na konci kurzu může být závěrečný test.

## Kdo co dělá

- **Lektor** kurz vytváří a upravuje. Kurz, který vytvořil, je jeho.
- **Garant** kontroluje kurzy jiných lektorů. Kurz schválí, nebo ho vrátí k úpravám s připomínkami. Vlastní kurz schválit nemůže.
- **Superadmin** může všechno. Kurz může vrátit k úpravám, i když už je schválený.
- **Student** vidí jen zveřejněné kurzy a zapisuje se do nich.

## Jak kurz vzniká

1. **Koncept.** Lektor založí kurz a vyplní název, popis a zaměření. Může nahrát podklady (soubory a odkazy na web).
2. **Generování pomocí AI (volitelné).** Z podkladů umí AI navrhnout moduly a jejich obsah. Lektor si zvolí, kolik modulů chce (1 až 20). Generovat jde jen u konceptu, po první ruční úpravě už ne. Když generování selže, dá se spustit znovu.
3. **Úpravy.** Lektor obsah upraví podle sebe. Upravovat jde, dokud kurz neodešle ke schválení.
4. **Ke schválení.** Kurz musí mít aspoň jeden modul. Během kontroly ho nejde měnit.
5. **Schválení, nebo vrácení.** Garant kurz schválí, nebo ho vrátí lektorovi k úpravám a napíše mu zpětnou vazbu. Vrácený kurz jde upravit a znovu odeslat.
6. **Zveřejnění.** Schválený kurz lektor zveřejní a studenti ho uvidí v katalogu. Zveřejnění jde kdykoli zrušit.
7. **Archivace.** Kurz, který už se nevyvíjí, jde archivovat. Archivovaný kurz už nejde měnit. Může ale dál zůstat v katalogu, dokud ho lektor nestáhne.

## Co uvidí student

- V katalogu jsou jen zveřejněné kurzy. Nahoře jsou kurzy s nejvíc zapsanými studenty.
- Platforma doporučuje kurzy, hlavně ze stejného oboru, jaký má student v už zapsaných kurzech. Kurzy, kam už je zapsaný, mezi doporučenými nejsou.
- Každý kurz má náhledový obrázek. Lektor ho nahraje, nebo ho nechá vygenerovat AI. Když žádný nemá, zobrazí se výchozí.

## Časté otázky

- **Proč nejde kurz upravit?** Kurz čeká na schválení, je schválený, nebo archivovaný. Schválený kurz může k úpravám vrátit jen superadmin. Tím se zároveň skryje z katalogu.
- **Proč nejde spustit AI generování?** Kurz už byl ručně upravený. AI generování jde jen u nového konceptu.
- **Proč nejde nahrát podklady?** Podklady jdou přidávat jen ve fázi konceptu. Soubor smí mít nejvýš 25 MB.
- **Proč nejde odeslat kurz ke schválení?** Kurz nemá žádný modul.
- **Jde kurz smazat?** Koncept lektor smaže úplně. Pozdější fáze lektor smaže, jen dokud kurz není zveřejněný. Jinak ho smí smazat jen superadmin.
- **Můžou mít dva kurzy stejný název?** Ne, název kurzu musí být jedinečný.

## Technické detaily

Endpointy, stavy, oprávnění a přesná pravidla jsou v [README](README.md).
