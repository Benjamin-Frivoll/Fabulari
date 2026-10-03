import { Component, OnInit, inject, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Auth, User } from '../../services/auth';
import { Group, GroupData } from '../../services/group';
import { Channel, ChannelData } from '../../services/channel';
import { GroupJoinRequest, GroupJoinRequestData } from '../../services/group-join-request';
import { ChannelJoinRequest, ChannelJoinRequestData } from '../../services/channel-join-request';

@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, FormsModule],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css',
  changeDetection: ChangeDetectionStrategy.Eager,
})

export class Dashboard implements OnInit {
  private authService = inject(Auth);
  private groupService = inject(Group);
  private channelService = inject(Channel);
  private groupJoinService = inject(GroupJoinRequest);
  private channelJoinService = inject(ChannelJoinRequest);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);

  currentUser: User | null = null;
  myGroups: GroupData[] = [];
  joinableGroups: GroupData[] = [];
  selectedGroup: GroupData | null = null;
  channels: ChannelData[] = [];
  newChannelName = '';
  successMessage = '';
  errorMessage = '';

  myGroupJoinRequests: GroupJoinRequestData[] = [];
  myChannelJoinRequests: ChannelJoinRequestData[] = [];

  ngOnInit() {
    this.currentUser = this.authService.getCurrentUser();

    if(!this.currentUser) {
      this.router.navigate(['/login']);
      return;
    }

    this.loadGroups();
    this.loadMyGroupJoinRequests();
  }

  loadGroups() {
    this.groupService.getGroups().subscribe(allGroups => {
      const uid = this.currentUser!.id;

      this.myGroups = allGroups.filter(g => g.members.includes(uid));
      this.joinableGroups = allGroups.filter(g => !g.members.includes(uid) && !g.bannedMembers.includes(uid));
      this.cdr.markForCheck();

      if(this.myGroups.length > 0) {
        this.selectGroup(this.myGroups[0]);
      }
    });
  }

  loadMyGroupJoinRequests() {
    this.groupJoinService.list(this.currentUser!.id).subscribe(requests => {
      // the endpoint returns an admin's group requests too, so keep only our own
      this.myGroupJoinRequests = requests.filter(r => (r.requestedBy?.id || r.requestedBy) === this.currentUser!.id);
      this.cdr.markForCheck();
    });
  }

  selectGroup(group: GroupData) {
    this.selectedGroup = group;

    this.channelService.getChannels(group.id).subscribe(channels => {
      this.channels = channels;
      this.cdr.markForCheck();
    });

    this.loadMyChannelJoinRequests(group.id);
  }

  loadMyChannelJoinRequests(groupId: string) {
    this.channelJoinService.list(this.currentUser!.id, groupId).subscribe(requests => {
      this.myChannelJoinRequests = requests.filter(r => (r.requestedBy?.id || r.requestedBy) === this.currentUser!.id);
      this.cdr.markForCheck();
    });
  }

  requestJoinGroup(group: GroupData) {
    this.groupJoinService.create(group.id, this.currentUser!.id).subscribe({
      next: () => {
        this.successMessage = `Requested to join "${group.name}", waiting for admin approval`;
        this.loadMyGroupJoinRequests();
        this.cdr.markForCheck();
        setTimeout(() => { this.successMessage = ''; this.cdr.markForCheck(); }, 2500);
      },
      error: (err) => this.showError(err)
    });
  }

  requestJoinChannel(channel: ChannelData) {
    this.channelJoinService.create(channel.id, this.currentUser!.id).subscribe({
      next: () => {
        this.successMessage = `Requested to join "${channel.name}", waiting for admin approval`;
        if(this.selectedGroup) {
          this.loadMyChannelJoinRequests(this.selectedGroup.id);
        }
        this.cdr.markForCheck();
        setTimeout(() => { this.successMessage = ''; this.cdr.markForCheck(); }, 2500);
      },
      error: (err) => this.showError(err)
    });
  }

  proposeChannel() {
    if(!this.newChannelName.trim() || !this.selectedGroup) {
      return;
    }

    this.channelService.requestChannel(this.newChannelName, this.selectedGroup.id, this.currentUser!.id).subscribe({
      next: () => {
        this.successMessage = 'Channel request submitted, waiting for admin approval';
        this.cdr.markForCheck();
        setTimeout(() => {
          this.successMessage = '';
          this.newChannelName = '';
          this.cdr.markForCheck();
        }, 2000);
      },
      error: (err) => this.showError(err)
    });
  }

  isChannelMember(channel: ChannelData): boolean {
    return channel.members.includes(this.currentUser!.id);
  }

  isGroupAdmin(group: GroupData | null): boolean {
    return !!group && group.admins.includes(this.currentUser!.id);
  }

  hasPendingGroupRequest(groupId: string): boolean {
    return this.myGroupJoinRequests.some(r => (r.groupId?.id || r.groupId) === groupId && r.status === 'pending');
  }

  hasPendingChannelRequest(channelId: string): boolean {
    return this.myChannelJoinRequests.some(r => (r.channelId?.id || r.channelId) === channelId && r.status === 'pending');
  }

  logout() {
    this.authService.logout();
    this.router.navigate(['/login']);
  }

  private showError(err: any) {
    this.errorMessage = err.error?.error || 'Something went wrong';
    this.cdr.markForCheck();
    setTimeout(() => { this.errorMessage = ''; this.cdr.markForCheck(); }, 3000);
  }
}