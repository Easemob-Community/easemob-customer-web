export type SessionStatus = 'CREATED' | 'AI_SERVING' | 'HUMAN_SERVING' | 'CLOSED' | 'EVALUATED'

export type HandlerType = 'AI' | 'HUMAN'

export type SceneType = 'ONE_TO_ONE' | 'COLLABORATIVE' | 'DEDICATED'

export interface SessionMember {
  agentId: string
  nickname: string
  role: string
}

export interface SessionAgent {
  id: string
  nickname: string
  avatar?: string
  role?: string
}

export type CustomerSystemEventType = 'TRANSFERRED' | 'QUEUE_UPDATE' | 'CLOSED' | 'INVITED'

export interface CustomerSystemEvent {
  type: CustomerSystemEventType
  agent?: SessionAgent
  position?: number
}

export interface ApiResult<T = any> {
  code: number
  msg: string
  data: T
}

export interface SessionInfo {
  sessionId: string
  groupId: string
  status: SessionStatus
  handlerType: HandlerType
  scene?: SceneType
  aiAccount: { id: string; nickname: string }
  agent?: SessionAgent
  teamName?: string
  members?: SessionMember[]
  welcome?: string
  queuePosition: number
}

export interface StartSessionResp {
  sessionId: string
  groupId: string
  status: SessionStatus
  handlerType: HandlerType
  scene?: SceneType
  aiAccount?: { id: string; nickname: string }
  aiAccountId?: string
  aiNickname?: string
  teamId?: number
  teamName?: string
  members?: SessionMember[]
  welcome: string
}

export interface GuestTokenResp {
  token: string
  userId: string
  easemobToken: string
  expiresIn: number
}
