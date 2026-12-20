import { FC } from 'react'
import { IChannel, IChannelRequirements, IChannelObject, IContentProps, ISetupProps, EChannelRefreshAction, IChannelMessageAction } from '@kwirthmagnify/kwirth-common-front'
import {
    EInstanceConfigScope, EInstanceMessageAction, EInstanceMessageFlow, EInstanceMessageType, ENotifyLevel, ESignalMessageLevel, IInstanceMessage, ISignalMessage
} from '@kwirthmagnify/kwirth-common'
import { SantacrashSetup, SantacrashIcon } from './SantacrashSetup'
import { SantacrashTabContent } from './SantacrashTabContent'
import { ISantacrashConfig, SantacrashConfig, SantacrashInstanceConfig } from './SantacrashConfig'
import { ISantacrashData, SantacrashData } from './SantacrashData'
import { ISantacrashMessageResponse } from '../common/SantacrashTypes'
import { isCrashed, isDelivered, keyOf } from './Presents'
import { requestDetail } from './Detail'
import { jingle, thud } from './Sound'

export class SantacrashChannel implements IChannel {
    private setupVisible = false
    SetupDialog: FC<ISetupProps> = SantacrashSetup
    TabContent: FC<IContentProps> = SantacrashTabContent
    channelId = 'santacrash'

    requirements: IChannelRequirements = {
        // every COMMAND (Detail) carries the access key: without it the core drops it
        accessString: true,
        clusterUrl: false,
        clusterInfo: false,
        exit: false,
        frontChannels: false,
        backChannels: false,
        metrics: false,
        // the back's refusals (a Detail it cannot give) are said, not swallowed
        notifier: true,
        notifications: true,
        setup: true,
        settings: false,
        palette: false,
        userSettings: false,
        // to ask for the detail of a present (RF4)
        webSocket: true,
    }

    getScope = () => EInstanceConfigScope.NONE
    getChannelIcon = (): JSX.Element => SantacrashIcon
    getSetupVisibility = (): boolean => this.setupVisible
    setSetupVisibility = (v: boolean): void => { this.setupVisible = v }

    processChannelMessage = (channelObject: IChannelObject, wsEvent: MessageEvent): IChannelMessageAction => {
        const msg = JSON.parse(wsEvent.data) as IInstanceMessage
        const data = channelObject.data as ISantacrashData
        if (msg.type === EInstanceMessageType.SIGNAL) {
            const signal = msg as ISignalMessage
            if (signal.level === ESignalMessageLevel.ERROR) {
                channelObject.notify?.(channelObject.channelId, ENotifyLevel.ERROR, signal.text || 'Santa Crash reported an error')
                return { action: EChannelRefreshAction.NONE }
            }
            if (signal.flow === EInstanceMessageFlow.RESPONSE && signal.action === EInstanceMessageAction.START && signal.instance) {
                channelObject.instanceId = signal.instance
            }
            return { action: EChannelRefreshAction.NONE }
        }
        const response = msg as ISantacrashMessageResponse
        if (response.msgtype !== 'santacrashmessageresponse') return { action: EChannelRefreshAction.NONE }

        const config = channelObject.config as ISantacrashConfig
        let delivered = false
        let crashed = false
        for (const present of response.presents ?? []) {
            const key = keyOf(present)
            const before = data.presents.get(key)
            // Sound (RF8) only on a change of a present already there: the first load is silent.
            if (before) {
                if (!isDelivered(before.state) && isDelivered(present.state)) delivered = true
                if (!isCrashed(before.state) && isCrashed(present.state)) crashed = true
            }
            data.presents.set(key, present)
            // the open panel follows its present
            if (key === data.selected && before && before.state !== present.state) requestDetail(channelObject, present)
        }
        for (const key of response.removed ?? []) data.presents.delete(key)
        if (response.detail && `${response.detail.namespace}/${response.detail.name}` === data.selected) data.detail = response.detail
        if (config?.sound) {
            if (crashed) thud()
            else if (delivered) jingle()
        }
        return { action: EChannelRefreshAction.REFRESH }
    }

    initChannel = async (channelObject: IChannelObject): Promise<boolean> => {
        channelObject.data = new SantacrashData()
        channelObject.instanceConfig = new SantacrashInstanceConfig()
        channelObject.config = new SantacrashConfig()
        return false
    }

    startChannel = (channelObject: IChannelObject): boolean => {
        const data = channelObject.data as ISantacrashData
        data.presents = new Map()
        data.selected = undefined
        data.detail = undefined
        data.started = true
        return true
    }

    // 'started' is what the tab reads to show the common not-started screen (ChannelNotStarted) again.
    stopChannel = (channelObject: IChannelObject): boolean => {
        (channelObject.data as ISantacrashData).started = false
        return true
    }
    pauseChannel = (_channelObject: IChannelObject): boolean => true
    continueChannel = (_channelObject: IChannelObject): boolean => true
    socketDisconnected = (_channelObject: IChannelObject): boolean => false
    socketReconnect = (_channelObject: IChannelObject): boolean => false
}
