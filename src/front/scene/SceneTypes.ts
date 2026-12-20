import { IPresent } from '../../common/SantacrashTypes'

/*
    Types of the scene (PLAN §3.1 and §3.2, validated 2026-12-19). Front only: none of them crosses to the back.
*/

/** What Santa is doing. */
export enum ESantaPose {
    Happy = 'happy',
    LookBack = 'lookback',
    Scared = 'scared',
    Dazed = 'dazed'
}

/** What a reindeer is doing (the gallop frame, 0..3, goes apart). */
export enum EReindeerPose {
    Gallop = 'gallop',
    Down = 'down'
}

/** The state of the whole sleigh, derived from the health (PRD §5.2 thresholds: 95 / 80 / 50 %). */
export enum ESleighMood {
    Flying = 'flying',
    Worried = 'worried',
    Smoking = 'smoking',
    Crashed = 'crashed'
}

/** Scene options (RF7). */
export interface ISceneOptions {
    snow: boolean
    /** false = prefers-reduced-motion or turned off in the config: a still scene */
    motion: boolean
}

/** What the scene needs to know about the cluster. */
export interface ISceneState {
    /** 0..1, share of healthy pods */
    health: number
    /** failing pods (Rudolph's nose) */
    failing: number
    presents: IPresent[]
}

/** A namespace's sack, as laid out by the scene (PLAN §3.2, D13 and D7 as adjusted). */
export interface ISack {
    /** or '+N namespaces' when the healthy ones are merged */
    namespace: string
    /** painted one by one: the broken ones always, the healthy ones while they fit */
    shown: IPresent[]
    /** healthy ones that do not fit, counted on the label */
    grouped: number
}

/** Where a present was painted in the last frame, in CSS pixels of the canvas: what the mouse points at (PLAN §3.4). */
export interface IPresentHit {
    x: number
    y: number
    w: number
    h: number
    present: IPresent
}

/** Internal particles of the background and of the smoke. */
export interface IStar { x: number; y: number; r: number; phase: number }
export interface ISnowflake { x: number; y: number; r: number; speed: number; drift: number }
export interface ISmokePuff { x: number; y: number; r: number; age: number; life: number }
