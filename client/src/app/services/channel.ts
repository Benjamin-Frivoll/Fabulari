import { Service, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface ChannelData {
    id: string;
    name: string;
    groupId: string;
    members: string[];
}

@Service()
export class Channel {
    private http = inject(HttpClient);
    private apiUrl = 'http://127.0.0.1:3000/api';

    getChannels(groupId: string): Observable<ChannelData[]> {
        return this.http.get<ChannelData[]>(`${this.apiUrl}/channels?groupId=${groupId}`);
    }

    createChannel(name: string, groupId: string, createdBy: string): Observable<ChannelData> {
        return this.http.post<ChannelData>(`${this.apiUrl}/channels`, { name, groupId, createdBy });
    }

    requestChannel(channelName: string, groupId: string, requestedBy: string): Observable<any> {
        return this.http.post(`${this.apiUrl}/channel-requests`, {
            channelName, groupId, requestedBy
        });
    }
}