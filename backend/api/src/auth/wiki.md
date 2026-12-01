# Přihlášení a můj profil

## K čemu to je

Přihlášením platforma ví, kdo jsi, a podle tvé role ti ukáže, co smíš dělat. Účty spravuje centrální přihlašovací služba. Platforma si od ní při přihlášení převezme tvůj e-mail, jméno a roli.

V profilu si nastavíš, jak se ti má zobrazovat jméno, jakým stylem s tebou má mluvit AI mentor a které e-maily od platformy chceš dostávat.

## Kdo co dělá

- **Student** se přihlásí, upraví si profil a studuje kurzy, do kterých je zapsaný.
- **Lektor** navíc vytváří vlastní kurzy.
- **Garant** navíc schvaluje kurzy a dohlíží na ně.
- **Superadmin** spravuje celou platformu.
- **Správce účtů** přiděluje role v přihlašovací službě. V aplikaci se role měnit nedá.

## Jak to funguje

1. **Přihlášení.** Přihlásíš se e-mailem a heslem. Platforma si ověří, kdo jsi, a načte tvoji roli.
2. **První přihlášení.** Při prvním přihlášení se ti v platformě automaticky založí účet. Nic dalšího vyplňovat nemusíš.
3. **Role.** Každý uživatel má v platformě jednu roli. Když jich má v přihlašovací službě víc, platí ta nejvyšší. Bez přidělené role jsi student.
4. **Změna role.** Novou roli ti přidělí správce. Projeví se po novém přihlášení.

Role se neberou z toho, co pošle prohlížeč. Platforma si je vždy ověří sama. Proto si nikdo nemůže přidat práva, která nemá.

## Můj profil

- **Jméno.** Při prvním přihlášení se převezme z přihlašovací služby. Pak si ho můžeš změnit. Další přihlášení ho už nepřepíše.
- **E-mail.** Převezme se z přihlašovací služby při každém přihlášení. V profilu se měnit nedá.
- **Styl AI mentora.** Vybíráš ve čtyřech oblastech: tón, informační hustota, forma výkladu a rétorické prostředky. Třeba tón může být formální, neutrální nebo přátelský. Co nevybereš, má výchozí nastavení. Mentor tvoji volbu použije u každé odpovědi.

## E-mailová upozornění

Platforma posílá e-maily o událostech kurzů. V profilu vidíš jen ta upozornění, která se týkají tvé role:

- **Všichni** dostanou e-mail, když se archivuje kurz, který mají rozestudovaný.
- **Lektor, garant a superadmin** dostávají e-maily o svých kurzech: kurz je vygenerovaný, generování selhalo, kurz je schválený, zamítnutý nebo mu bylo zrušeno schválení.
- **Garant a superadmin** navíc dostanou e-mail, když autor pošle kurz ke schválení.

Většinu upozornění si můžeš vypnout. Některá jsou povinná, třeba zamítnutí vlastního kurzu. Ty vypnout nejdou, protože o nich autor kurzu musí vědět.

V profilu najdeš i historii e-mailů, které ti platforma poslala.

## Časté otázky

- **Proč nevidím funkce lektora, i když bych je měl mít?** Roli přiděluje správce. Po změně role se odhlas a znovu přihlas.
- **Jak si změním e-mail?** V platformě nijak. E-mail se bere z přihlašovací služby. Obrať se na správce.
- **Změnil jsem si jméno. Přepíše se mi při dalším přihlášení?** Ne. Jméno z přihlašovací služby se převezme jen poprvé.
- **Proč se mi nedaří přihlásit, i když heslo je správně?** Tvůj účet může být deaktivovaný. Obrať se na správce.
- **Proč nejde vypnout některé upozornění?** Je povinné pro tvoji roli. O takové události musíš vědět.
- **Proč v nastavení nevidím upozornění na schvalování kurzů?** Ta se týkají jen garantů a superadminů.

## Technické detaily

Endpointy, oprávnění a přesná pravidla jsou v [README](README.md).
