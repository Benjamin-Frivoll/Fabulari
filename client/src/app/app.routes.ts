import { Routes } from '@angular/router';
import { Login } from './components/login/login';
import { Register } from './components/register/register';
import { Dashboard } from './components/dashboard/dashboard';
import { GroupCreate } from './components/group-create/group-create';
import { ChatRoom } from './components/chat-room/chat-room';
import { GroupAdmin } from './components/group-admin/group-admin';
import { SuperAdmin } from './components/super-admin/super-admin';
import { Profile } from './components/profile/profile';

export const routes: Routes = [
    { path: 'login', component: Login },                    //on url /login angular renders login component
    { path: 'register', component: Register },              //same here jsut for the register path
    { path: 'dashboard', component: Dashboard },
    { path: 'group-create', component: GroupCreate},
    { path: 'dashboard/group/:groupId/channel/:channelId', component: ChatRoom },
    { path: 'dashboard/group/:groupId/admin', component: GroupAdmin },
    { path: 'superAdmin', component: SuperAdmin },
    { path: 'profile', component: Profile },
    { path: '', redirectTo: 'login', pathMatch: 'full' },   //if you visit localhost directly you will automatically be redirected to /login. only works when path is completely emply
    { path: '**', redirectTo: 'login' },                    //** is a wildcard matching anything else that is not patht i have defined
];
