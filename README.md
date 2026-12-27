# Clouteo

Calcio da tavolo a colpi di dito, in realtà aumentata sul Meta Quest 3 e a mani nude. È un gioco originale, con miniature, squadre e regole proprie.

**[Gioca](https://mizioromano.github.io/clouteo/)** dal browser del Quest 3. Su telefono e computer si gioca sullo schermo.

- **Mirare:** metti il dito dietro la base: i puntini mostrano la corsa della miniatura e, su Facile e Medio, quella della palla.
- **Tirare:** dai una schicchera, oppure pizzica la miniatura, tira indietro e rilascia.
- **Parare:** impugna la stecca rossa del portiere. Si illumina quando l'avversario ha la palla nella tua area.
- **Spostare il tavolo:** afferra una delle quattro maniglie d'ottone. Con due mani lo giri.
- **Lavagnetta:** difficoltà, misura del campo e appoggio su un tavolo vero.
- **Regole:** tre tocchi per miniatura, otto per azione. Il gol vale solo se tiri dalla metà avversaria. Vince chi arriva a tre.

`main.js` contiene grafica e comandi, `sim.js` fisica, regole e avversario. In `sorgenti/` ci sono gli script che hanno generato miniature, stanza e luci.

Usa [three.js](https://threejs.org) (MIT) e i modelli delle mani di [webxr-input-profiles](https://github.com/immersive-web/webxr-input-profiles) (MIT).
