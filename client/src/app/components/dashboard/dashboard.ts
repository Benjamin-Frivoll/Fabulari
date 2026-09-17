import { Component, OnInit, inject, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Auth, User } from '../../services/auth';
import { Group, GroupData } from '../../services/group';
import { Channel, ChannelData } from '../../services/channel';

@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, FormsModule],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css',
  changeDetection: ChangeDetectionStrategy.Eager,
})

export class Dashboard {
  private authService = inject(Auth);
  private groupService = inject(Group);
  private channelService = inject(Channel);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);

  currentUser: User | null = null;
  myGroups: GroupData[] = [];
  selectedGroup: GroupData | null = null;
  channels: ChannelData[] = [];
  newChannelName = '';

  //mock data
  mockGroupRequests = [
    { name: 'Group 6', status: 'Pending' },
  ];

  mockChannelRequests = [
    { name: 'channel7', status: 'Rejected' },
    { name: 'channel27', status: 'Pending' },
  ];

  ngOnInit() {        //lifecycle hook, runs once when component loads
    this.currentUser = this.authService.getCurrentUser();

    if(!this.currentUser) {
      this.router.navigate(['/login']);
      return;
    }

    this.loadGroups();
  }

  loadGroups() {
    this.groupService.getGroups().subscribe(allGroups => {
      this.myGroups = allGroups.filter(g => g.members.includes(this.currentUser!.id));  //! tells javascript there 100% chance is not null here
      this.cdr.markForCheck();

      if(this.myGroups.length > 0) {
        this.selectGroup(this.myGroups[0]);
      }
    });
  }

  selectGroup(group: GroupData) {
    this.selectedGroup = group;
    this.channelService.getChannels(group.id).subscribe(channels => {
      this.channels = channels;
      this.cdr.markForCheck();
    });
  }

  proposeChannel() {
    if(!this.newChannelName.trim() || !this.selectedGroup) {
      return;
    }

    this.channelService.createChannel(this.newChannelName, this.selectedGroup.id, this.currentUser!.id).subscribe(newChannel => {
      this.channels.push(newChannel);
      this.newChannelName = '';
    });
  }

  logout() {
    this.authService.logout();
    this.router.navigate(['/login']);
  }
}
