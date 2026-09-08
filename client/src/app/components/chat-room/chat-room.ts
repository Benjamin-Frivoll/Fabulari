import { Component, OnInit, inject, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Auth, User } from '../../services/auth';
import { Group, GroupData } from '../../services/group';
import { Channel, ChannelData } from '../../services/channel';

@Component({
  selector: 'app-chat-room',
  imports: [FormsModule, RouterLink],
  templateUrl: './chat-room.html',
  styleUrl: './chat-room.css',
  changeDetection: ChangeDetectionStrategy.Eager,
})

export class ChatRoom implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private authService = inject(Auth);
  private groupService = inject(Group);
  private channelService = inject(Channel);
  private cdr = inject(ChangeDetectorRef);

  currentUser: User | null = null;
  group: GroupData | null = null;
  channel: ChannelData | null = null;
  channels: ChannelData[] = [];
  messageText = '';

  //mock data
  messages = [
    { sender: 'anna@test.com', text: 'Hey world', isAdmin: false },
    { sender: 'casper@mock.com', text: 'it`s hello world...', isAdmin: true },
    { sender: 'anna@test.com', text: 'whatever', isAdmin: false },
  ];

  notifications = [
    { text: 'anna joined the chat', type: 'join' },
    { text: 'yoel left the chat', type: 'leave' },
  ];

  onlineUsers = [
    { name: 'anna@test.com', isAdmin: false },
    { name: 'casper@mock.com', isAdmin: true },
    { name: 'you', isAdmin: false },
  ];

  ngOnInit() {
    this.currentUser = this.authService.getCurrentUser();

    if(!this.currentUser) {
      this.router.navigate(['/login']);
      return;
    }

    const groupId = this.route.snapshot.paramMap.get('groupId');
    const channelId = this.route.snapshot.paramMap.get('channelId');

    if(groupId) {
      this.groupService.getGroup(groupId).subscribe(group => {
        this.group = group;
        this.cdr.markForCheck();
      });

      this.channelService.getChannels(groupId).subscribe(channels => {
        this.channels = channels;
        this.channel = channels.find(c => c.id === channelId) || null;
        this.cdr.markForCheck();
      });
    }
  }

  sendMessage() {
    if(!this.messageText.trim()) {
      return;
    }

    this.messages.push({
      sender: this.currentUser?.email || 'you',
      text: this.messageText,
      isAdmin: this.group?.admins.includes(this.currentUser?.id || '') || false,
    });
    this.messageText = '';
  }

  switchChannel(channel: ChannelData) {
    this.channel = channel;
    this.router.navigate(['/dashboard/group', this.group?.id, 'channel', channel.id]);
  }
}
