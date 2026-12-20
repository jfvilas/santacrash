import { IChannelObject } from '@kwirthmagnify/kwirth-common-front'
import { EInstanceMessageAction, EInstanceMessageFlow, EInstanceMessageType } from '@kwirthmagnify/kwirth-common'
import { ESantacrashCommand, IPresent, ISantacrashMessage } from '../common/SantacrashTypes'

/** RF4: asks the back for the detail of a present; the answer comes back as `detail` (SantacrashChannel). */
export const requestDetail = (channelObject: IChannelObject, present: IPresent): void => {
    const ws = channelObject.webSocket
    if (!ws || ws.readyState !== WebSocket.OPEN || !channelObject.instanceId) return
    const message: ISantacrashMessage = {
        action: EInstanceMessageAction.COMMAND,
        flow: EInstanceMessageFlow.REQUEST,
        type: EInstanceMessageType.DATA,
        channel: 'santacrash',
        instance: channelObject.instanceId,
        msgtype: 'santacrashmessage',
        accessKey: channelObject.accessString ?? '',
        command: ESantacrashCommand.Detail,
        namespace: present.namespace,
        name: present.name,
    }
    ws.send(JSON.stringify(message))
}
