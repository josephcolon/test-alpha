/** An animal friend on the bench: the same model as outside, with real cloth on. It breathes, blinks, hops and looks about. */
import { Group, Mesh } from 'three';
import '../../life/animals.ts';
import { lookOf } from '../../life/friends.ts';
import { Spring, clamp, damp } from '../../core/math.ts';
import { Builder, toyMat } from '../../render/toy.ts';
import { ClothBuilder, type FabricMats } from '../looks/fabric.ts';
import { buildFriendHat, buildOutfit, fitOf, type Fit, type Outfit } from '../looks/outfit.ts';

export const KINDS = ['rabbit', 'otter', 'hedgehog', 'puffin', 'fox', 'cat', 'dog', 'mouse', 'sheep', 'goose'] as const;

export class Animal {
  readonly root = new Group();
  readonly body = new Group();
  readonly head: Mesh;
  readonly fit: Fit;
  readonly kind: string;
  readonly crown: number;
  readonly neck: number;
  private readonly eyes: Mesh;
  private readonly mats: FabricMats | null;
  private cloth: Mesh | null = null;
  private toys: Mesh | null = null;
  private hat: Mesh | null = null;
  private hop = 0;
  private readonly squash = new Spring(0, 170, 11);
  private readonly phase: number;
  /** Where it looks: turned by this much. */
  gaze = 0;

  /** Without `mats` it wears the clothes of the world outside: coarser, and cheaper to draw. */
  constructor(kind: string, mats: FabricMats | null, phase = 0) {
    const look = lookOf(kind) ?? lookOf('rabbit')!;
    this.kind = kind;
    this.mats = mats;
    this.phase = phase;
    this.crown = look.crown;
    this.neck = look.neck;
    const torso = look.body.mesh();
    this.fit = fitOf(torso.geometry, look.neck);
    this.head = look.head.mesh();
    this.head.position.y = look.neck;
    const e = new Builder(), [x, y, z, r] = look.eyes;
    for (const s of [-1, 1]) e.eye(r, [s * x, 0, z], { rot: [-0.08, s * 0.42, 0] });
    this.eyes = e.mesh(toyMat, false);
    this.eyes.position.y = y;
    this.head.add(this.eyes);
    this.body.add(torso, this.head);
    this.root.add(this.body);
  }

  wear(o: Outfit | null, trim = true): void {
    for (const m of [this.cloth, this.toys, this.hat]) {
      m?.removeFromParent();
      m?.geometry.dispose();
    }
    this.cloth = this.toys = this.hat = null;
    if (!o) return;
    const toy = new Builder(), cloth = this.mats ? new ClothBuilder() : null;
    buildOutfit({ cloth, toy }, o, trim, this.fit);
    if (cloth && !cloth.empty) {
      this.cloth = new Mesh(cloth.build(), this.mats!.flat);
      this.cloth.castShadow = this.cloth.receiveShadow = true;
      this.body.add(this.cloth);
    }
    if (o.cut || o.shoes || o.bag) {
      this.toys = toy.mesh();
      this.body.add(this.toys);
    }
    if (o.hat) {
      const h = new Builder();
      buildFriendHat(h, o.hat, this.crown);
      this.hat = h.mesh();
      this.head.add(this.hat);
    }
  }
  /** The cloth itself, for stamps. */
  get sheet(): Mesh | null {
    return this.cloth;
  }
  joy(k = 1): void {
    if (this.hop <= 0) this.hop = k;
  }
  poke(k = 1): void {
    this.squash.v += 2.2 * k;
  }
  update(t: number, dt: number, calm = 1): void {
    if (this.hop > 0) {
      this.hop -= dt * 1.9;
      if (this.hop <= 0) this.squash.v = -3;
    }
    const up = this.hop > 0 ? Math.sin(clamp(this.hop, 0, 1) * Math.PI) * 0.3 * calm : 0, q = clamp(this.squash.step(0, dt), -1, 1), p = this.phase;
    this.body.position.y = up;
    this.body.scale.set(1 - q * 0.04, 1 + q * 0.05 + Math.sin(t * 2 + p) * 0.008, 1 - q * 0.04);
    this.head.rotation.y = damp(this.head.rotation.y, this.gaze + Math.sin(t * 0.6 + p) * 0.16, 5, dt);
    this.head.rotation.z = Math.sin(t * 1.1 + p) * 0.05;
    const k = ((t + p * 1.7) % 4.2) / 0.16;
    this.eyes.scale.y = this.hop > 0.2 ? 0.55 : k < 1 ? 1 - Math.sin(k * Math.PI) * 0.88 : 1;
  }
}
