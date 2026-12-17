# Uživatelé a styl AI mentora

## K čemu to je

Každý, kdo se do platformy přihlásí, má v ní svůj účet s jednou rolí. Podle role platforma pozná, co smí dělat.

Každý uživatel si navíc může nastavit, jakým stylem s ním mluví AI mentor. Stejné vysvětlení někomu sedí stručně a věcně, jinému přátelsky a s příklady.

## Kdo co dělá

- **Každý přihlášený uživatel** si nastavuje vlastní styl AI mentora v profilu.
- **Superadmin** vidí přehled všech aktivních uživatelů a jejich rolí.
- **Správce účtů** přiděluje role v centrální přihlašovací službě. V platformě se role ani účty ručně nezakládají.

## Role

| Role | Kdo to je |
| --- | --- |
| Student | Každý přihlášený uživatel. Zapisuje se do kurzů a studuje je. |
| Lektor | Vytváří a spravuje vlastní kurzy. |
| Garant | Schvaluje kurzy a dohlíží na ně. |
| Superadmin | Spravuje celou platformu. |

Vyšší role umí vše, co nižší. Lektor se tedy může zapsat do kurzu jako student.

## Styl AI mentora

Styl se skládá ze čtyř oblastí. V každé vybereš jednu možnost:

- **Tón**: formální, neutrální nebo přátelský.
- **Informační hustota**: nízká, střední nebo vysoká.
- **Forma výkladu**: výkladová, instruktážní nebo narativní.
- **Rétorické prostředky**: věcné, s příklady nebo s analogiemi.

Kde nic nevybereš, platí výchozí nastavení. Změnit můžeš jen jednu oblast, ostatní zůstanou, jak byly.

Mentor tvůj styl použije u každé odpovědi. Změna se projeví hned u další otázky.

## Co uvidí superadmin

- Seznam aktivních uživatelů s e-mailem, jménem a rolí.
- Deaktivované účty v seznamu nejsou.

## Časté otázky

- **Jak si změním roli?** V platformě nijak. Roli přiděluje správce v přihlašovací službě. Projeví se po novém přihlášení.
- **Proč mi mentor odpovídá jinak než kamarádovi?** Každý má vlastní styl. Zkontroluj si ho v profilu.
- **Vybral jsem styl, ale jedna možnost zmizela. Co se stalo?** Možnost byla mezitím vyřazena. Mentor pak používá výchozí nastavení dané oblasti. Vyber si v profilu jinou.
- **Proč nejde uložit styl?** Vybraná možnost nepatří k dané oblasti nebo už neexistuje. Obnov stránku a vyber znovu.

## Technické detaily

Endpointy, oprávnění a přesná pravidla jsou v [README](README.md).
