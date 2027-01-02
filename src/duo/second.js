// Who holds what while two play on one screen. `pad` is the second player's
// controller, which the first player's input then leaves alone in play (menus
// answer to it still), and `keys` whether they share the keyboard instead: the
// arrows and the keys round them.
export const second={pad:null,keys:false}
export const shared=new Set(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','ShiftRight','ControlRight','Enter','Slash','Period','Comma','KeyL','KeyK','Quote','Semicolon'])
