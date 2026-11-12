import {describe,it,expect} from 'vitest';
import {reflection,refraction,mirrorImage} from '../../diagrams/optics/physics';
import {makeOptics} from '../../diagrams/optics/definition';
describe('Garage batch 1 optics calculations',()=>{
 it('keeps the incident ray fixed while mirror rotation doubles the reflected turn',()=>{
  expect(reflection(50,10)).toEqual({incidence:40,outgoing:150,turn:20});
  expect(reflection(50,-15).turn).toBe(-30);
 });
 it('reproduces the real, virtual, convex and moving-object mirror questions',()=>{
  expect(mirrorImage(15,-10)).toMatchObject({v:-30,m:-2,nature:'real'});
  expect(mirrorImage(10,-15)).toMatchObject({v:30,m:3,nature:'virtual'});
  expect(mirrorImage(20,20)).toMatchObject({v:10,m:.5,nature:'virtual'});
  expect(mirrorImage(25,-20).v!-mirrorImage(30,-20).v!).toBe(-40);
  expect(mirrorImage(10,-10).v).toBeNull();
 });
 it('obeys Snell and distinguishes the critical angle from TIR',()=>{
  expect(refraction(60,1,Math.sqrt(3)).angle).toBeCloseTo(30);
  expect(refraction(30,1,1.5).angle).toBeCloseTo(19.471,2);
  expect(refraction(0,1,1.5).angle).toBe(0);
  expect(refraction(50,1.5,1).tir).toBe(true);
  const critical=Math.asin(1/1.5)*180/Math.PI;
  expect(refraction(critical,1.5,1)).toEqual({tir:false,angle:90});
 });
 it('rejects impossible inputs and round-trips each definition',()=>{
  for(const kind of ['plane-reflection','spherical-mirror','plane-refraction'] as const){
   const d=makeOptics(kind);
   expect(d.parseSyntax(d.syntax(d.defaults)).values).toEqual(d.defaults);
   expect(()=>d.parseSyntax('model: '+kind+'\n/unknown: 1')).toThrow();
  }
  expect(()=>makeOptics('plane-reflection').validate({incidence:'10',rotation:'30'})).toThrow();
  expect(()=>makeOptics('plane-refraction').validate({n1:'NaN'})).toThrow();
  expect(()=>makeOptics('spherical-mirror').validate({'object-distance':'0'})).toThrow();
 });
});
