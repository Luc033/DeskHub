import test from 'node:test';
import assert from 'node:assert/strict';
import { keyboard, ticketText } from '../src/features/attendances/description/keyboard.js';
import {
  available,
  firstFree,
  ordered,
} from '../src/features/attendances/description/descriptionShortcuts.js';

test('30 posições, Num Lock, grupos, tipo, posição ocupada e cancelamento', () => {
  const rows = [];
  const k = keyboard();
  const key = (code, extra = {}, state = {}) => k.key({ code, altKey: true, ...extra }, state);
  for (let i = 0; i < 30; i++) {
    const { modifier, digit } = firstFree(rows);
    rows.push({ modifier, digit, type: i % 2 ? 'phone' : 'both', active: i !== 0 });
    key('AltLeft');
    assert.equal(key('KeyD').action, 'focus');
    key('KeyD', { type: 'keyup' });
    key('AltLeft', {type:'keyup',altKey:false});
    const combo = { altKey:false, shiftKey: i >= 10, ctrlKey: i >= 20, key: 'End' };
    assert.deepEqual(key('Numpad' + digit, combo), { group: modifier, digit, action: 'pick' });
    assert.equal(key('Numpad' + digit, combo), undefined);
    assert.equal(key('Digit' + digit, combo, { open: true }), undefined);
    key('AltLeft', { type: 'keyup' });
  }
  assert.equal(firstFree(rows), undefined);
  assert.equal(available(rows, 'phone').length, 29);
  assert.equal(available(rows, 'ticket').length, 14);
  assert.deepEqual(
    ordered(rows.reverse(), 'none').map((r) => r.digit),
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 0],
  );
  for (const cancel of [() => k.reset(), () => key('Escape'), () => key('KeyA')]) {
    key('AltLeft');
    key('KeyD');
    key('AltLeft',{type:'keyup',altKey:false});
    cancel();
    assert.equal(key('Numpad1',{altKey:false}), undefined);
  }
});
test('AltGr, IME, diálogos, somente leitura, cópia e Enter', () => {
  const k = keyboard(),
    key = (code, extra = {}, state = {}) => k.key({ code, altKey: true, ...extra }, state);
  key('AltRight');
  assert.equal(key('KeyD'), undefined);
  k.reset();
  key('AltLeft');
  for (const flags of [
    { isComposing: true },
    { getModifierState: () => true },
    { keyCode: 229 },
    { metaKey: true },
  ])
    assert.equal(key('KeyD', flags), undefined);
  assert.equal(key('KeyD', {}, { readOnly: true }), undefined);
  for (const code of ['KeyC', 'KeyV', 'KeyF', 'KeyG', 'KeyD', 'KeyB']) {
    assert.equal(key(code, { ctrlKey: true }, { readOnly: true }).action, code);
    assert.equal(key(code, { ctrlKey: true }, { blocked: true }), undefined);
    assert.equal(key(code, { ctrlKey: true, altKey: false }), undefined);
    assert.equal(key(code, { ctrlKey: true, getModifierState: () => true }), undefined);
    assert.equal(key(code, { ctrlKey: true }, { open: true }), undefined);
  }
  const enter = { key: 'Enter', altKey: false, ctrlKey: true, shiftKey: true };
  for (const state of [{ blocked: true }, { open: true }, { readOnly: true }])
    assert.equal(key('Enter', enter, state), undefined);
  assert.equal(key('Enter', enter).action, 'finish');
  assert.equal(key('Enter', { key: 'Enter', altKey: false }), undefined);
  assert.equal(ticketText('###00123'), '#00123');
  assert.equal(ticketText('#'), '');
});

test('Ctrl + Alt esquerdo + D copia sem armar ou consumir um preset', () => {
  const k = keyboard();
  const key = (code, extra = {}, state = {}) => k.key({ code, altKey: true, ctrlKey: true, ...extra }, state);
  assert.equal(key('KeyD'), undefined);
  key('AltRight');
  assert.equal(key('KeyD'), undefined);
  k.reset();
  key('AltLeft');
  assert.equal(key('KeyD', { getModifierState: (name) => name === 'AltGraph' }), undefined);
  assert.equal(key('KeyD', { isComposing: true }), undefined);
  assert.equal(key('KeyD', { shiftKey: true }), undefined);
  assert.equal(key('KeyD', {}, { open: true }), undefined);
  assert.equal(key('KeyD', { ctrlKey: false }).action, 'focus');
  assert.equal(key('KeyD').action, 'KeyD');
  assert.equal(key('Numpad1', { ctrlKey: false }), undefined);
  assert.equal(key('KeyD', { ctrlKey: false }).action, 'focus');
  key('AltLeft',{type:'keyup',ctrlKey:false,altKey:false});
  assert.equal(key('Numpad1', { ctrlKey: false,altKey:false }).action, 'pick');
});

test('janela de dois segundos, Alt solto, F2, Esc e modificadores físicos',()=>{
 let time=10
 const k=keyboard(()=>time)
 const press=(code,opts={},state={})=>k.key({code,...opts},state)
 const arm=()=>{press('AltLeft',{altKey:true});press('KeyD',{altKey:true})}
 const release=()=>press('AltLeft',{type:'keyup'})
 arm()
 assert.equal(press('Numpad1',{altKey:true}),undefined)
 release()
 assert.equal(press('Numpad1'),undefined)
 arm();release()
 time+=1999
 press('ShiftLeft',{shiftKey:true})
 assert.deepEqual(press('Numpad0',{shiftKey:true,key:'Insert'}),{action:'pick',group:'shift',digit:0})
 assert.equal(press('F2').action,'focus')
 time+=2000
 assert.equal(press('Numpad2'),undefined)
 press('F2')
 assert.equal(press('Escape').action,'cancel')
 assert.equal(press('Numpad1'),undefined)
 for(const cancel of [()=>k.cancel(),()=>press('Digit1'),()=>press('KeyX'),()=>press('AltRight'),()=>press('Numpad3',{}, {blocked:true})]){
 k.reset();press('F2');cancel()
 assert.equal(press('Numpad1'),undefined)
 }
 k.reset()
 assert.equal(press('F2',{}, {readOnly:true}),undefined)
 assert.equal(press('F2',{}, {blocked:true}),undefined)
 assert.equal(press('F2',{ctrlKey:true}),undefined)
 assert.equal(press('Numpad2',{}, {open:true}).action,'pick')
})
