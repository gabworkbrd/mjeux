# Valbrume · Le relais des crêtes

Depuis le menu Bêta, choisir Valbrume. La vallée est fictive. Pour jouer localement, servir la racine de MJEUX par HTTP. Aucun compte ni service distant requis.

## Expédition

Suis le losange doré. Au départ, descends du véhicule et avance vers le bois sur la gauche. Chaque construction se fait à pied au repère. L'atelier débloque la gamme courte, le pont ouvre le nord et le refuge permet d'attendre le matin. La carte indique le véhicule garé en orange. Après le dixième objectif, la vallée reste ouverte.

- Flèches ou ZQSD / WASD pour conduire et marcher. Bas freine puis recule. Espace freine, Maj permet de courir.
- E pour descendre ou remonter à l'arrêt, F pour agir. C change la caméra. Glisser pour regarder.
- M ouvre la carte. P ouvre les commandes. H active les phares supplémentaires, L la gamme courte, R ramène le véhicule sur une piste, T permet de dormir près du refuge.
- Sur écran tactile, utiliser les commandes superposées et le menu de pause.

Sauvegarde locale sous `valbrume-expedition-v1`. Sans WebGL, la carte vue du dessus conserve le même parcours et la même physique.

## Ressources

Vallée, véhicule et constructions générés dans le jeu. La couverture est une capture de la scène. Ressources locales de MJEUX réutilisées ici :

- [Three.js, licence MIT](../vtt/THREE-LICENSE.txt), [Barlow Condensed, SIL OFL](../vtt/OFL.txt) et conifères générés pour [Gravity DH](../vtt/README.md).
- Textures [Muddy Tracks](https://polyhaven.com/a/muddy_tracks) et [Rock 3](https://polyhaven.com/a/rock_3) de Poly Haven, [CC0](https://polyhaven.com/license), adaptées dans [Dustline](../dustline/README.md).

Tests depuis la racine avec `node --test valbrume/valley.test.cjs`.
