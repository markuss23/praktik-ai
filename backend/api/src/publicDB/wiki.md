# Veřejná databáze materiálů

## K čemu to je

Veřejná databáze je sdílená knihovna výukových materiálů. Lektoři a další uživatelé v ní sdílí pracovní listy, prezentace, videa a další podklady k výuce.

Každý materiál před zveřejněním zkontroluje garant. Díky tomu je v databázi jen obsah, který prošel kontrolou kvality.

Na stránce Veřejná databáze najdeš tři záložky: Veřejná databáze, Sbírky a Moje sbírka.

## Kdo co dělá

- **Kdokoli, i bez přihlášení,** prochází seznam zveřejněných materiálů a veřejné sbírky.
- **Přihlášený uživatel** otevírá detail materiálu, stahuje soubory, hodnotí cizí materiály, vytváří vlastní materiály, kopie a sbírky.
- **Autor materiálu** ho upravuje, nahrává k němu soubory, posílá ho ke schválení a po schválení ho zveřejní nebo skryje.
- **Garant** posuzuje materiály čekající na schválení. Píše k nim komentáře a vydává verdikt.
- **Superadmin** může upravit a smazat jakýkoli materiál nebo sbírku.

## Jak to funguje

1. **Koncept.** Vytvoříš materiál, vyplníš popis, zařazení (obor, cílová skupina, úroveň, obtížnost, kompetence) a nahraješ soubory. Materiál je **koncept** a vidíš ho jen ty.
2. **Odeslání ke schválení.** Když je materiál hotový, pošleš ho garantovi. Materiál pak **čeká na schválení** a sám ho zpátky nestáhneš.
3. **Posouzení.** Garant si materiál projde. Může ti napsat komentář a pak vydá verdikt:
   - **schváleno** – materiál je **schválený**,
   - **vrátit k úpravě** – materiál můžeš opravit a poslat znovu,
   - **zamítnuto** – materiál je **zamítnutý** a znovu ho poslat nejde.
4. **Zveřejnění.** Schválený materiál se sám nezveřejní. Zveřejníš ho ty, až budeš chtít. Stejně ho můžeš zase skrýt.
5. **Život ve veřejné databázi.** Ostatní tvůj zveřejněný materiál vidí, stahují, hodnotí a ukládají do sbírek. Když to povolíš, mohou si z něj udělat vlastní kopii.

Když garant svůj verdikt později zruší, materiál se vrátí mezi materiály čekající na schválení a přestane být veřejný.

## Kopie materiálu

Z cizího zveřejněného materiálu si můžeš udělat vlastní kopii, pokud to autor povolil. Kopie převezme zařazení originálu, tedy obor, cílovou skupinu, úroveň, obtížnost a kompetence. Název a popis zadáš sám. Soubory se nekopírují, nahraješ vlastní.

Kopie je nový materiál. Prochází stejným schválením jako každý jiný. Z kopie už další kopii udělat nejde.

## Hodnocení

Zveřejněný schválený materiál můžeš ohodnotit jednou až pěti hvězdami a připsat komentář. Každý materiál hodnotíš jen jednou, hodnocení ale můžeš upravit nebo smazat. Vlastní materiál hodnotit nejde.

## Sbírky

Sbírka je tvoje složka materiálů. Ukládáš do ní schválené materiály, které chceš mít po ruce. Svou sbírku můžeš zveřejnit a ostatní ji pak najdou v záložce Sbírky.

Ve sbírce ostatní vidí jen zveřejněné schválené materiály. Tvoje vlastní nezveřejněné materiály vidíš ve své sbírce jen ty.

## Proč to funguje takhle

- **Schválení před zveřejněním.** Garant ručí za kvalitu obsahu. Do databáze se tak nedostane nic, co neprošlo kontrolou.
- **Zveřejnění je na autorovi.** Schválení znamená, že materiál je v pořádku. Kdy ho ukážeš ostatním, rozhoduješ ty.
- **Úpravy jen v konceptu nebo po vrácení.** Garant schválil konkrétní obsah. Kdyby šel schválený materiál měnit, ostatní by mohli dostat neschválenou verzi.
- **Zveřejněný materiál nejde smazat.** Ostatní ho mohou mít ve sbírkách nebo z něj dělat kopie. Nejdřív ho skryj.
- **Kopie drží zařazení originálu.** Kopie zůstává ve stejném oboru a na stejné úrovni jako materiál, ze kterého vznikla.

## Časté otázky

- **Proč nejde materiál upravit?** Upravit jde jen koncept nebo materiál, který garant vrátil k úpravě. Schválený materiál, materiál čekající na schválení ani zamítnutý materiál upravit nejde.
- **Proč nejde materiál smazat?** Materiál je zveřejněný, nejdřív ho skryj. Schválený materiál, ze kterého smějí ostatní dělat kopie, smazat nejde vůbec. Koncept nejde smazat, pokud už k němu existují hodnocení, komentáře nebo záznamy ve sbírkách.
- **Proč nejde materiál znovu poslat ke schválení?** Garant ho zamítl. Znovu poslat jde jen materiál vrácený k úpravě.
- **Proč nejde udělat kopii?** Materiál není zveřejněný, autor kopie nepovolil, nebo jde sám o kopii.
- **Proč nejde materiál ohodnotit?** Je to tvůj vlastní materiál, materiál není schválený, nebo už jsi ho hodnotil. Své hodnocení můžeš upravit.
- **Proč nejde materiál přidat do sbírky?** Do sbírky jde jen schválený materiál. Nezveřejněný materiál může do sbírky přidat jen jeho autor. Materiál už také může ve sbírce být.
- **Proč nejde nahrát soubor?** Soubor jde nahrát jen ke konceptu nebo k vrácenému materiálu. Jeden soubor může mít nejvýš 30 MB.
- **Proč nevidím detail materiálu?** Detail a soubory jsou jen pro přihlášené. Přihlas se. Materiál také nemusí být zveřejněný.
- **Proč nejde vytvořit materiál nebo sbírku s tímto názvem?** Už máš materiál nebo sbírku se stejným názvem. Zvol jiný.
- **Vidí ostatní moje koncepty?** Ne. Koncept vidíš jen ty. Materiál čekající na schválení vidí navíc garanti.

## Technické detaily

Endpointy, stavy, oprávnění a přesná pravidla jsou v [README](README.md).
