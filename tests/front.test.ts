import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { EChannelRefreshAction, EInstanceMessageAction, EInstanceMessageFlow, EInstanceMessageType, ENotifyLevel, ESignalMessageLevel, ISignalMessage } from '@kwirthmagnify/kwirth-common'
import type { IChannelObject } from '@kwirthmagnify/kwirth-common-front'
import { EContainerState, EPresentState, ESantacrashCommand, IPresent, ISantacrashMessage, ISantacrashMessageResponse } from '../src/common/SantacrashTypes'
import { STATE_TEXT, ageOf, countsOf, isCrashed, isDelivered, keyOf, sceneStateOf } from '../src/front/Presents'
import { buildSacks } from '../src/front/scene/Scene'
import { SantacrashChannel } from '../src/front/SantacrashChannel'
import { ISantacrashData } from '../src/front/SantacrashData'
import { ISantacrashConfig } from '../src/front/SantacrashConfig'

/*
    The front of Santa Crash without a browser: D14 (what is healthy), the counter, the order inside a sack, and the
    channel fed with the back's messages.
*/

const present = (name: string, state: EPresentState, namespace = 'shop', owner = 'Deployment/web'): IPresent =>
    ({ namespace, name, owner, state, restarts: 0, phase: 'Running', reason: '', created: '' })

describe('D14: what counts as healthy', () => {
    const delivered = [EPresentState.Wrapped, EPresentState.Opened]
    const crashed = [EPresentState.Falling, EPresentState.Broken, EPresentState.Burst, EPresentState.Empty, EPresentState.Coal]
    const wrapping = [EPresentState.Wrapping, EPresentState.Untied, EPresentState.Fading]

    test('every state is in exactly one group', () => {
        for (const state of Object.values(EPresentState)) {
            const groups = [delivered.includes(state), crashed.includes(state), wrapping.includes(state)].filter(Boolean)
            assert.equal(groups.length, 1, state)
        }
    })
    for (const state of delivered) test(`${state} is delivered`, () => {
        assert.equal(isDelivered(state), true)
        assert.equal(isCrashed(state), false)
    })
    for (const state of crashed) test(`${state} is crashed`, () => {
        assert.equal(isCrashed(state), true)
        assert.equal(isDelivered(state), false)
    })
    for (const state of wrapping) test(`${state} is neither`, () => {
        assert.equal(isCrashed(state), false)
        assert.equal(isDelivered(state), false)
    })
    test('every state has words', () => {
        for (const state of Object.values(EPresentState)) assert.ok(STATE_TEXT[state])
    })
})

describe('counter and scene state', () => {
    const pods = [
        present('a', EPresentState.Wrapped), present('b', EPresentState.Opened),
        present('c', EPresentState.Falling), present('d', EPresentState.Wrapping), present('e', EPresentState.Fading),
    ]
    test('countsOf: delivered, crashed, wrapping', () => assert.deepEqual(countsOf(pods), [2, 1, 2]))
    test('no pods: full health', () => assert.deepEqual(sceneStateOf([], false), { health: 1, failing: 0, presents: [] }))
    test('health = 1 - crashed / total; a rollout does not lower it', () => {
        const state = sceneStateOf(pods, false)
        assert.equal(state.health, 0.8)
        assert.equal(state.failing, 1)
        assert.equal(state.presents.length, 5)
    })
    test('RF6: only the broken ones are drawn, the health still counts every pod', () => {
        const state = sceneStateOf(pods, true)
        assert.deepEqual(state.presents.map(p => p.name), ['c'])
        assert.equal(state.health, 0.8)
    })
    test('keyOf', () => assert.equal(keyOf(present('a', EPresentState.Wrapped)), 'shop/a'))
})

describe('ageOf', () => {
    const now = Date.parse('2026-12-19T12:00:00Z')
    const cases: [string, string][] = [
        ['2026-12-19T11:59:20Z', '40s'], ['2026-12-19T11:48:00Z', '12m'], ['2026-12-19T07:00:00Z', '5h'],
        ['2026-12-16T12:00:00Z', '3d'], ['2026-12-19T12:00:05Z', '0s'], ['', ''], ['not a date', ''],
    ]
    for (const [iso, age] of cases) test(`${iso || '(empty)'} -> ${age || '(empty)'}`, () => assert.equal(ageOf(iso, now), age))
})

describe('D8: inside a sack, by owner', () => {
    test('the presents of a sack go grouped by owner, then by name', () => {
        const sacks = buildSacks([
            present('z', EPresentState.Wrapped, 'shop', 'StatefulSet/db'),
            present('b', EPresentState.Wrapped, 'shop', 'Deployment/web'),
            present('y', EPresentState.Wrapped, 'shop', 'StatefulSet/db'),
            present('a', EPresentState.Wrapped, 'shop', 'Deployment/web'),
        ], 5)
        assert.deepEqual(sacks[0].shown.map(p => p.name), ['a', 'b', 'y', 'z'])
    })
})

// ── The channel, fed with the back's messages ───────────────────────────────────────────────────────

class FakeSocket {
    readyState = WebSocket.OPEN
    sent: string[] = []
    send(text: string): void { this.sent.push(text) }
}

const notified: string[] = []

const channelObject = async (sound = false): Promise<[SantacrashChannel, IChannelObject, FakeSocket]> => {
    const channel = new SantacrashChannel()
    const socket = new FakeSocket()
    const object = {
        channelId: 'santacrash',
        instanceId: '',
        accessString: 'the-key',
        webSocket: socket as unknown as WebSocket,
        notify: (_id: string | undefined, level: ENotifyLevel, text: string) => { notified.push(`${level}:${text}`) },
    } as unknown as IChannelObject
    await channel.initChannel(object)
    ;(object.config as ISantacrashConfig).sound = sound
    channel.startChannel(object)
    return [channel, object, socket]
}

const response = (payload: Pick<ISantacrashMessageResponse, 'presents' | 'removed' | 'detail'>): MessageEvent => {
    const msg: ISantacrashMessageResponse = {
        action: EInstanceMessageAction.NONE, flow: EInstanceMessageFlow.UNSOLICITED, type: EInstanceMessageType.DATA,
        channel: 'santacrash', instance: 'i1', msgtype: 'santacrashmessageresponse', ...payload,
    }
    return { data: JSON.stringify(msg) } as MessageEvent
}

const signal = (action: EInstanceMessageAction, level: ESignalMessageLevel, text: string): MessageEvent => {
    const msg: ISignalMessage = { action, flow: EInstanceMessageFlow.RESPONSE, type: EInstanceMessageType.SIGNAL, channel: 'santacrash', instance: 'i1', level, text }
    return { data: JSON.stringify(msg) } as MessageEvent
}

describe('SantacrashChannel (front)', () => {
    test('start: the instance id from the START signal; nothing to refresh', async () => {
        const [channel, object] = await channelObject()
        const action = channel.processChannelMessage(object, signal(EInstanceMessageAction.START, ESignalMessageLevel.INFO, 'started'))
        assert.equal(object.instanceId, 'i1')
        assert.equal(action.action, EChannelRefreshAction.NONE)
    })

    test('an error signal is notified, not swallowed', async () => {
        const [channel, object] = await channelObject()
        notified.length = 0
        channel.processChannelMessage(object, signal(EInstanceMessageAction.COMMAND, ESignalMessageLevel.ERROR, 'Pod shop/x is not in this channel'))
        assert.deepEqual(notified, [`${ENotifyLevel.ERROR}:Pod shop/x is not in this channel`])
    })

    test('presents arrive, change and go', async () => {
        const [channel, object] = await channelObject()
        const data = object.data as ISantacrashData
        const action = channel.processChannelMessage(object, response({ presents: [present('a', EPresentState.Wrapping), present('b', EPresentState.Wrapped)] }))
        assert.equal(action.action, EChannelRefreshAction.REFRESH)
        assert.deepEqual([...data.presents.keys()], ['shop/a', 'shop/b'])
        channel.processChannelMessage(object, response({ presents: [present('a', EPresentState.Wrapped)] }))
        assert.equal(data.presents.get('shop/a')?.state, EPresentState.Wrapped)
        channel.processChannelMessage(object, response({ removed: ['shop/b'] }))
        assert.deepEqual([...data.presents.keys()], ['shop/a'])
    })

    test('a message of another channel is ignored', async () => {
        const [channel, object] = await channelObject()
        const action = channel.processChannelMessage(object, { data: JSON.stringify({ type: EInstanceMessageType.DATA, msgtype: 'other' }) } as MessageEvent)
        assert.equal(action.action, EChannelRefreshAction.NONE)
    })

    test('the detail is kept only for the open panel', async () => {
        const [channel, object] = await channelObject()
        const data = object.data as ISantacrashData
        const detail = { namespace: 'shop', name: 'a', containers: [{ name: 'app', init: false, ready: true, state: EContainerState.Running, reason: '', restarts: 0 }], events: [] }
        channel.processChannelMessage(object, response({ detail }))
        assert.equal(data.detail, undefined)
        data.selected = 'shop/a'
        channel.processChannelMessage(object, response({ detail }))
        assert.deepEqual(data.detail, detail)
    })

    test('the open panel asks again when its present changes state', async () => {
        const [channel, object, socket] = await channelObject()
        const data = object.data as ISantacrashData
        object.instanceId = 'i1'
        channel.processChannelMessage(object, response({ presents: [present('a', EPresentState.Wrapped)] }))
        data.selected = 'shop/a'
        channel.processChannelMessage(object, response({ presents: [present('a', EPresentState.Wrapped)] }))
        assert.equal(socket.sent.length, 0)
        channel.processChannelMessage(object, response({ presents: [present('a', EPresentState.Falling)] }))
        const asked = JSON.parse(socket.sent[0]) as ISantacrashMessage
        assert.equal(asked.command, ESantacrashCommand.Detail)
        assert.equal(asked.msgtype, 'santacrashmessage')
        // without it the core drops the COMMAND before it reaches the channel
        assert.equal(asked.accessKey, 'the-key')
        assert.equal(asked.instance, 'i1')
        assert.deepEqual([asked.namespace, asked.name], ['shop', 'a'])
    })

    test('with sound on and no audio (node), a crash does not break the channel', async () => {
        const [channel, object] = await channelObject(true)
        channel.processChannelMessage(object, response({ presents: [present('a', EPresentState.Wrapped)] }))
        channel.processChannelMessage(object, response({ presents: [present('a', EPresentState.Falling)] }))
        channel.processChannelMessage(object, response({ presents: [present('a', EPresentState.Wrapped)] }))
        assert.equal((object.data as ISantacrashData).presents.get('shop/a')?.state, EPresentState.Wrapped)
    })

    test('start again: an empty sleigh and no panel', async () => {
        const [channel, object] = await channelObject()
        const data = object.data as ISantacrashData
        channel.processChannelMessage(object, response({ presents: [present('a', EPresentState.Wrapped)] }))
        data.selected = 'shop/a'
        channel.stopChannel(object)
        assert.equal(data.started, false)
        channel.startChannel(object)
        assert.equal(data.presents.size, 0)
        assert.equal(data.selected, undefined)
        assert.equal(data.started, true)
    })
})
