import { Service } from '@angular/core';
import { io, Socket } from 'socket.io-client';
import { Subject, Observable } from 'rxjs';

export interface ChatMessage {
    id: string;
    channelId: string;
    author: { id: string; email: string; username: string };
    content: string;
    imageData?: string;
    createdAt: string;
}

export interface Presence {
    type: 'join' | 'leave';
    email: string;
    text: string;
}

export interface RoomUser {
    id: string;
    email: string;
    username: string;
    isAdmin: boolean;
}

@Service()
export class SocketService {
    private socket: Socket | null = null;
    private serverUrl = 'http://127.0.0.1:3000';

    private newMessage$ = new Subject<ChatMessage>();
    private presence$ = new Subject<Presence>();
    private error$ = new Subject<string>();
    private roomUsers$ = new Subject<RoomUser[]>();

    connect(userId: string): void {
        if(this.socket) {
            return;
        }

        // identity goes in the handshake, so the server knows who we are BEFORE
        // any event is processed - no 'identify' race
        this.socket = io(this.serverUrl, { auth: { userId } });

        this.socket.on('new-message', (msg: ChatMessage) => this.newMessage$.next(msg));
        this.socket.on('presence', (p: Presence) => this.presence$.next(p));
        this.socket.on('error-message', (m: string) => this.error$.next(m));
        this.socket.on('room-users', (users: RoomUser[]) => this.roomUsers$.next(users));

        // connection-level failure (e.g. the auth middleware rejected us)
        this.socket.on('connect_error', (err) => this.error$.next(err.message));
    }

    joinChannel(channelId: string): void {
        this.socket?.emit('join-channel', channelId);
    }

    leaveChannel(channelId: string): void {
        this.socket?.emit('leave-channel', channelId);
    }

    sendMessage(channelId: string, content: string, imageData?: string): void {
        this.socket?.emit('send-message', { channelId, content, imageData: imageData || '' });
    }

    onNewMessage(): Observable<ChatMessage> {
        return this.newMessage$.asObservable();
    }

    onPresence(): Observable<Presence> {
        return this.presence$.asObservable();
    }

    onError(): Observable<string> {
        return this.error$.asObservable();
    }

    onRoomUsers(): Observable<RoomUser[]> {
        return this.roomUsers$.asObservable();
    }

    disconnect(): void {
        this.socket?.disconnect();
        this.socket = null;
    }
}