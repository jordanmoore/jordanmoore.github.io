// Things: every item on the page can be picked up and turned where it sits.
//
// The page is stills until something is reached for. One WebGL renderer, kept
// off screen, then draws whichever models are in use, and each frame is copied
// into that item's own small canvas. So there is a single 3D context however
// many things have been turned, and a thing keeps the pose it was left in even
// once its model has been let go to save memory.
//
// The look (lights, tone mapping, exposure, framing) follows the supplied
// viewer in ../viewer/source/player.js, so a frame drawn here matches the
// poster it replaces and the change from still to live can't be seen.
//
// Build with `npm install && npm run build` in this folder. It writes
// ../things.js, which is the file the page loads.

import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const ASSETS = '/things/viewer/';
const MAX_LOADED = 5; // models kept in memory at once

// Feel, as the supplied viewer has it.
const TURN_SPEED = 0.76;
const DAMPING = 0.13;
const KEY_STEP = Math.PI / 10;
const MIN_POLAR = 0.002;
const MAX_POLAR = Math.PI - 0.002;

// Per-object settings from the supplied viewer. Anything not listed gets the
// default exposure and the standard lights.
const EXPOSURE = {
  midori: 0.82, anbernic: 0.819, ipod: 0.92, ipad: 1.06, snes: 0.842, nes: 0.795,
  xm6: 1.04, po33: 1.01, milky: 0.817, iamthat: 0.91, creative: 0.868, owala: 1,
  k3: 0.95, element: 0.88, timeless: 0.803, beastie: 0.905, v60: 1, tolkien: 0.92,
};
const DEFAULT_EXPOSURE = 0.9;
const LIGHTS = {
  standard: {
    lamps: [[1.87, -0.83, 1.38, 1.22], [0.5, -0.62, -0.92, -0.75], [0.48, 1, -0.15, 0.5], [1.45, 0.55, 0.7, -1.25]],
    ambient: 0.72,
    environment: 0.49,
  },
  xm6: {
    lamps: [[2.14, -0.87, 1.38, 1.1], [1.15, -0.62, -0.92, -0.75], [1.14, 1, -0.15, 0.59], [1.45, 0.55, 0.7, -1.25]],
    ambient: 0.93,
    environment: 0.71,
  },
};
const LAMP_COLOURS = [0xfff8ef, 0xe4edff, 0xecf4ff, 0xfff7ed];

// ---------------------------------------------------------------------------
// The studio: one renderer, one set of lights, whichever model is being drawn.

function createStudio() {
  const canvas = document.createElement('canvas');
  // Throws where WebGL isn't available, which leaves the page as stills.
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setClearColor(0, 0);
  renderer.toneMapping = T.NeutralToneMapping;

  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(20, 1, 0.012, 3);
  const target = new T.Vector3();
  const rig = new T.Group();
  rig.rotation.order = 'YXZ';
  scene.add(rig);
  const lamps = LAMP_COLOURS.map((colour) => {
    const lamp = new T.DirectionalLight(colour, 1);
    rig.add(lamp);
    return lamp;
  });
  const ambient = new T.HemisphereLight(0xfffdf9, 0xe5e3e0, 0.72);
  scene.add(ambient);

  function surround() {
    const pmrem = new T.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    scene.environment = pmrem.fromScene(room, 0.055).texture;
    room.dispose();
    pmrem.dispose();
  }
  surround();

  const studio = { canvas, lost: false, onrestore: null };
  let onStage = null;

  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    studio.lost = true;
  });
  canvas.addEventListener('webglcontextrestored', () => {
    studio.lost = false;
    surround();
    if (studio.onrestore) studio.onrestore();
  });

  studio.load = (id) =>
    new GLTFLoader().loadAsync(ASSETS + id + '.glb').then((file) => {
      file.scene.traverse((mesh) => {
        if (!mesh.isMesh) return;
        const material = mesh.material;
        if (material.normalMap) material.normalMap.anisotropy = 4;
        if (id === 'po33' && material.name.includes('foil')) addCollarOcclusion(material);
        if (id === 'v60') finishV60(material);
        if (material.map) material.map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
        if (material.name.startsWith('Display')) {
          material.emissiveMap = material.map;
          material.emissive.setScalar(0.37);
          material.color.setScalar(0.6);
        }
      });
      return file.scene;
    });

  studio.release = (model) => {
    if (onStage === model) {
      scene.remove(model);
      onStage = null;
    }
    model.traverse((mesh) => {
      if (!mesh.isMesh) return;
      mesh.geometry.dispose();
      [].concat(mesh.material).forEach((material) => {
        Object.keys(material).forEach((key) => {
          if (material[key] && material[key].isTexture) material[key].dispose();
        });
        material.dispose();
      });
    });
  };

  // Draw one thing, in the pose it currently has, at w x h pixels.
  studio.render = (thing, w, h) => {
    if (canvas.width !== w || canvas.height !== h) renderer.setSize(w, h, false);
    if (onStage !== thing.model) {
      if (onStage) scene.remove(onStage);
      scene.add(thing.model);
      onStage = thing.model;
    }

    const lights = LIGHTS[thing.id] || LIGHTS.standard;
    lamps.forEach((lamp, i) => {
      const [power, x, y, z] = lights.lamps[i];
      lamp.intensity = power;
      lamp.position.set(x, y, z);
    });
    ambient.intensity = lights.ambient;
    scene.environmentIntensity = lights.environment;
    renderer.toneMappingExposure = EXPOSURE[thing.id] || DEFAULT_EXPOSURE;

    const frame = thing.frame;
    const distance = frame.height * 3.14;
    camera.aspect = w / h;
    camera.fov = (2 * Math.atan(Math.max(frame.height, frame.width / camera.aspect) / (2 * distance)) * 180) / Math.PI;
    camera.near = 0.088 * distance;
    camera.far = distance * 2.7;
    camera.updateProjectionMatrix();
    target.set(0, frame.targetY, 0);
    camera.position.setFromSphericalCoords(distance, thing.polar, thing.azimuth).add(target);
    camera.lookAt(target);

    // The lights travel with the camera, so a thing is lit the same from any side.
    rig.rotation.y = thing.azimuth;
    rig.rotation.x = 0.66 * (thing.polar - Math.PI / 2);

    renderer.render(scene, camera);
  };

  return studio;
}

// Contact shading at the PO-33's two encoder holes, from the supplied viewer.
function addCollarOcclusion(material) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 board;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n board=position*1000.;');
    shader.fragmentShader =
      'varying vec3 board;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
 if(board.z>9.5){
 float edge=min(length(board.xy-vec2(19.15,12.9)),length(board.xy-vec2(38.55,12.9)));
 outgoingLight*=1.-.61*(1.-smoothstep(4.1,9.8,edge));
 }
 #include <opaque_fragment>`
      );
  };
}

function finishV60(material) {
  if (!material.name.startsWith('V60')) return;
  material.transparent = true;
  material.depthWrite = false;
  const strength = material.opacity;
  if (material.name.includes('spiral') || material.name.includes('relief')) {
    material.side = T.DoubleSide;
    material.forceSinglePass = true;
  }
  material.customProgramCacheKey = () => 'v60-as-1';
  material.onBeforeCompile = (shader) => {
    shader.uniforms.density = { value: strength };
    shader.fragmentShader =
      'uniform float density;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
     vec3 V=normalize(vViewPosition);
     vec3 R=reflect(-V,normal);
     float nv=abs(dot(normal,V));
     float fresnel=pow(1.0-nv,3.1);
     float soft=0.34+0.72*pow(max(0.,dot(R,normalize(vec3(-.5,.7,.3)))),6.);
     float a=1.-smoothstep(.015,.10,abs(R.x+.63*R.z+.12*R.y));
     float b=1.-smoothstep(.015,.045,abs(R.x-.36*R.z+.31*R.y));
     float c=1.-smoothstep(.022,.084,abs(R.y-.28*R.z));
     float box=clamp(.94*a+.73*b+.72*c,0.,1.);
     float bright=smoothstep(.07,.58,max(outgoingLight.r-.28,0.));
     vec3 shadow=vec3(.016,.020,.031);
     vec3 shine=vec3(1.3,1.4,1.5);
     float band=clamp(box*.79+bright*.52,0.,1.);
     float thicker=smoothstep(.33,.40,density);
     float faceEdge=1.-smoothstep(.01,.38,nv);
     float bevel=pow(abs(R.y),17.0);
     float scatter=smoothstep(.76,1.0,box);
     band=clamp(band+thicker*(.12+.15*bevel),0.,1.);
     float rim=step(.48,density);
     float strip=1.-smoothstep(.025,.19,abs(R.y+.54*R.x-.24*R.z));
     float inner=1.-smoothstep(.01,.19,abs(R.x-.84*R.y+.18*R.z));
     band=clamp(band+(strip*.72+inner*.41+.08)*(.34+.66*thicker),0.,1.);
     float sideGlint=pow(1.-abs(nv-.32),10.);
     band=clamp(band+sideGlint*(.67*thicker+.18),0.,1.);
     vec3 tint=mix(vec3(.22,.26,.3)*soft,shadow,smoothstep(.04,.38,fresnel)+0.0);
     tint=mix(tint,shadow,(.84*rim+.28*thicker)*(1.-band));
     outgoingLight=mix(tint,shine,band*band*.86);
     float base=.024+density*.175+fresnel*.365+faceEdge*.141;
     float clarity=thicker*(.15+.25*faceEdge)+.16*rim;
     diffuseColor.a=clamp(base+clarity+band*(.14+thicker*.27)+.052*scatter,.036,.91);
     #include <opaque_fragment>
   `
      );
  };
}

// ---------------------------------------------------------------------------
// The page.

const list = document.querySelector('.things');
const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
const saving = navigator.connection && navigator.connection.saveData;

let studio = null; // made on first need; false where WebGL isn't available
let raf = 0;
let then = 0;

const things = list
  ? Array.from(list.querySelectorAll('.thing[data-thing]'), (el) => ({
      id: el.dataset.thing,
      el,
      stage: el.querySelector('.thing__stage'),
      view: el.querySelector('.thing__view'),
      canvas: null,
      context: null,
      frame: null, // camera framing from the manifest
      rest: null, // the pose the poster shows
      azimuth: 0,
      polar: 0,
      turnBy: 0, // rotation still to come, eased in a little each frame
      tiltBy: 0,
      model: null,
      loading: null,
      used: 0,
      pointer: null,
      x: 0,
      y: 0,
      intent: 0,
      gesture: null,
      homing: false, // on its way back to rest
      stale: false,
    }))
  : [];

const framed = fetch(ASSETS + 'manifest.json')
  .then((response) => response.json())
  .then((manifest) => {
    manifest.forEach((entry) => {
      const thing = things.find((t) => t.id === entry.id);
      if (!thing) return;
      const camera = entry.camera;
      thing.frame = camera;
      thing.rest = { azimuth: (camera.azimuth * Math.PI) / 180, polar: ((90 - camera.elevation) * Math.PI) / 180 };
      thing.azimuth = thing.rest.azimuth;
      thing.polar = thing.rest.polar;
    });
  });

function getStudio() {
  if (studio === null) {
    try {
      studio = createStudio();
      studio.onrestore = () => {
        things.forEach((thing) => {
          if (thing.model) thing.stale = true;
        });
        request();
      };
      list.setAttribute('data-ready', '');
    } catch (e) {
      studio = false;
    }
  }
  return studio;
}

function shortest(angle) {
  return ((((angle + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI;
}

// Whether a thing is, or is on its way to being, somewhere other than at rest.
function turned(thing) {
  if (!thing.rest) return false;
  return (
    Math.abs(shortest(thing.azimuth + thing.turnBy - thing.rest.azimuth)) > 0.01 ||
    Math.abs(thing.polar + thing.tiltBy - thing.rest.polar) > 0.01
  );
}

function request() {
  if (!raf) raf = requestAnimationFrame(tick);
}

function tick(now) {
  raf = 0;
  const dt = Math.min(0.05, Math.max(0.001, (now - then) / 1000));
  then = now;
  const ease = calm.matches ? 1 : 1 - Math.pow(1 - DAMPING, dt * 60);
  let moving = false;

  things.forEach((thing) => {
    if (!thing.model || !studio || studio.lost) return;
    if (thing.turnBy || thing.tiltBy) {
      let turn = thing.turnBy * ease;
      let tilt = thing.tiltBy * ease;
      if (Math.abs(thing.turnBy - turn) < 0.0005 && Math.abs(thing.tiltBy - tilt) < 0.0005) {
        // Near enough: take the rest in one go, so it lands where it was sent.
        turn = thing.turnBy;
        tilt = thing.tiltBy;
      }
      thing.azimuth += turn;
      thing.polar = Math.min(MAX_POLAR, Math.max(MIN_POLAR, thing.polar + tilt));
      thing.turnBy -= turn;
      thing.tiltBy -= tilt;
      if (thing.turnBy || thing.tiltBy) {
        moving = true;
      } else if (thing.homing) {
        thing.azimuth = thing.rest.azimuth;
        thing.polar = thing.rest.polar;
        thing.homing = false;
      }
      thing.stale = true;
    }
    if (thing.stale) draw(thing);
  });

  if (moving) request();
}

function draw(thing) {
  const scale = Math.min(window.devicePixelRatio || 1, 3);
  const w = Math.round(thing.stage.clientWidth * scale);
  const h = Math.round(thing.stage.clientHeight * scale);
  if (!w || !h) return;
  if (!thing.canvas) {
    thing.canvas = document.createElement('canvas');
    thing.canvas.className = 'thing__live';
    thing.context = thing.canvas.getContext('2d');
    thing.view.appendChild(thing.canvas);
  }
  if (thing.canvas.width !== w || thing.canvas.height !== h) {
    thing.canvas.width = w;
    thing.canvas.height = h;
  }
  studio.render(thing, w, h);
  thing.context.clearRect(0, 0, w, h);
  thing.context.drawImage(studio.canvas, 0, 0);
  thing.stale = false;
  thing.el.setAttribute('data-live', '');
}

// Keep only the most recently handled models. A thing that loses its model
// keeps showing the last frame drawn, and loads it again if picked back up.
function trim() {
  const loaded = things.filter((thing) => thing.model);
  if (loaded.length <= MAX_LOADED) return;
  loaded
    .filter((thing) => thing.pointer === null && !thing.turnBy && !thing.tiltBy)
    .sort((a, b) => a.used - b.used)
    .slice(0, loaded.length - MAX_LOADED)
    .forEach((thing) => {
      studio.release(thing.model);
      thing.model = null;
    });
}

// Bring a thing to life: load its model, then draw it over its poster.
function wake(thing, wanted) {
  thing.used = performance.now();
  if (thing.model || studio === false) return;
  if (wanted) thing.stage.setAttribute('aria-busy', 'true');
  if (thing.loading) return;
  thing.loading = framed
    .then(() => {
      if (!thing.frame || !getStudio()) throw new Error('still');
      return studio.load(thing.id);
    })
    .then((model) => {
      thing.model = model;
      thing.loading = null;
      thing.stale = true;
      trim();
      request();
    })
    .catch(() => {
      thing.loading = null;
    })
    .then(() => thing.stage.removeAttribute('aria-busy'));
}

function reset(thing) {
  if (!thing.rest) return;
  if (thing.model) {
    thing.turnBy = shortest(thing.rest.azimuth - thing.azimuth);
    thing.tiltBy = thing.rest.polar - thing.polar;
    thing.homing = true;
    request();
  } else {
    // Nothing to animate with, so go back to the poster.
    thing.azimuth = thing.rest.azimuth;
    thing.polar = thing.rest.polar;
    thing.turnBy = 0;
    thing.tiltBy = 0;
    thing.el.removeAttribute('data-live');
  }
}

function listen(thing) {
  const stage = thing.stage;

  // A mouse resting on a thing is about to pick it up, so have it ready.
  stage.addEventListener('pointerenter', (event) => {
    if (event.pointerType !== 'mouse' || saving) return;
    clearTimeout(thing.intent);
    thing.intent = setTimeout(() => wake(thing), 120);
  });
  stage.addEventListener('pointerleave', () => clearTimeout(thing.intent));
  stage.addEventListener('focus', () => wake(thing));

  stage.addEventListener('pointerdown', (event) => {
    if (studio === false || thing.pointer !== null) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    thing.pointer = event.pointerId;
    thing.x = event.clientX;
    thing.y = event.clientY;
    try {
      stage.setPointerCapture(event.pointerId);
    } catch (e) {}
    stage.setAttribute('data-held', '');
    // A finger might only be scrolling past, so a touch has to show it means
    // to turn the thing (by heading sideways) before anything is done with it.
    const sure = event.pointerType !== 'touch';
    thing.gesture = { sure, dx: 0, dy: 0, turn: 0, tilt: 0 };
    if (sure) wake(thing, true);
  });

  stage.addEventListener('pointermove', (event) => {
    if (event.pointerId !== thing.pointer) return;
    const gesture = thing.gesture;
    const dx = event.clientX - thing.x;
    const dy = event.clientY - thing.y;
    const perPixel = (2 * Math.PI * TURN_SPEED) / Math.max(stage.clientHeight, 280);
    thing.x = event.clientX;
    thing.y = event.clientY;
    gesture.turn -= dx * perPixel;
    gesture.tilt -= dy * perPixel;
    if (!gesture.sure) {
      gesture.dx += dx;
      gesture.dy += dy;
      if (Math.abs(gesture.dx) < 6 || Math.abs(gesture.dx) < Math.abs(gesture.dy)) return;
      gesture.sure = true;
    }
    thing.turnBy += gesture.turn;
    thing.tiltBy += gesture.tilt;
    gesture.turn = 0;
    gesture.tilt = 0;
    thing.homing = false;
    wake(thing, true);
    request();
  });

  const drop = (event) => {
    if (event.pointerId !== thing.pointer) return;
    thing.pointer = null;
    thing.gesture = null;
    stage.removeAttribute('data-held');
    if (event.type === 'pointerup') wake(thing, true); // a tap wakes it too
  };
  stage.addEventListener('pointerup', drop);
  stage.addEventListener('pointercancel', drop);
  stage.addEventListener('lostpointercapture', drop);

  stage.addEventListener('dblclick', () => reset(thing));

  stage.addEventListener('keydown', (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const turn = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
    if (turn) {
      event.preventDefault();
      thing.turnBy += turn[0] * KEY_STEP;
      thing.tiltBy += turn[1] * KEY_STEP;
      thing.homing = false;
      wake(thing, true);
      request();
    } else if (event.key === 'Home' || event.key === '0' || (event.key === 'Escape' && turned(thing))) {
      event.preventDefault();
      reset(thing);
    }
  });

  // Now that it can be turned, let the keyboard reach it and say what it is.
  stage.tabIndex = 0;
  stage.setAttribute('role', 'img');
  stage.setAttribute('aria-roledescription', '3D model');
  stage.setAttribute('aria-labelledby', thing.id + '-name ' + thing.id + '-meta');
  stage.setAttribute('aria-describedby', 'things-help');
}

if (things.length) {
  // Find out early whether this browser can draw them at all. If it can't,
  // nothing below is offered and the page stays as it was served.
  const begin = () => {
    if (!getStudio()) return;
    things.forEach(listen);
    new ResizeObserver(() => {
      things.forEach((thing) => {
        if (thing.model) thing.stale = true;
      });
      request();
    }).observe(list);
  };
  if (window.requestIdleCallback) window.requestIdleCallback(begin, { timeout: 1500 });
  else setTimeout(begin, 200);
}
