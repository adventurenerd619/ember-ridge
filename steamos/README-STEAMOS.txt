EMBER RIDGE - SteamOS / Steam Deck
==================================

Install (Desktop Mode)
  1. Copy "Ember Ridge-<version>-linux-x64.tar.gz" to the Deck (for example into Downloads).
  2. Right-click it > Extract Here (or: tar xzf "Ember Ridge-...tar.gz").
  3. Open a terminal (Konsole) in the extracted folder and run:
         bash install.sh
     This installs to ~/Applications/EmberRidge, adds a menu entry, and adds the game
     to your Steam library (SteamOS's steamos-add-to-steam).
  4. Switch back to Gaming Mode. Ember Ridge is in Library > Non-Steam.

Library artwork
  install.sh also installs Ember Ridge's capsule art, banner and logo for the shortcut.
  If Steam hadn't saved the new shortcut yet, restart Steam once and run:
         python3 ~/Applications/EmberRidge/set-steam-art.py
  Or set them by hand: in the library, right-click the game > Manage > Set custom artwork
  (art/capsule-tall.png), and on the game page right-click the banner > Set custom background
  (art/hero.png) / Set custom logo (art/logo.png). The files are in ~/Applications/EmberRidge/art/.

Controls (Steam Deck)
  A ........ Spin / skip ahead; START a bonus; respin / next free spin; pick a Trail Map spot (a random one); OK
  B ........ Back / close / stop autoplay
  X ........ Autoplay 25 spins (press again to stop)
  Y ........ Buy a bonus
  D-pad / left stick ... Bet - / +
  L1 / R1 .. Value of one credit down / up
  L2 ....... Show credits / dollars
  R2 ....... Turbo
  START .... Menu & Settings (rules, Camp Log stats, add play money, sound, motion, quit)
  VIEW ..... Sound on / off
  In any menu or dialog the D-pad moves the highlight, A selects and B closes; in the rules and the
  Camp Log L1 / R1 turn the page. While you use the controller a button guide shows in the corner.
  The touchscreen also works everywhere (tap a Trail Map spot to choose it yourself).

  Extra controllers (PS4/PS5/Xbox) connected to the Deck work too. If one works in Steam's
  menus but not in the game, open the game's Controller settings in Gaming Mode and make sure
  Steam Input is enabled for that controller type.

The game starts fullscreen in Gaming Mode. Saves are kept in ~/.config/ember-ridge/.
Play money only: credits are free, fictional and have no cash value.
