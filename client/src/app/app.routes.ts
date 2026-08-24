import { Routes } from '@angular/router';
import { Login } from './components/login/login';
import { Register } from './components/register/register';
import { Dashboard } from './components/dashboard/dashboard';
import { GroupCreate } from './components/group-create/group-create';

export const routes: Routes = [
    { path: 'login', component: Login },                    //on url /login angular renders login component
    { path: 'register', component: Register },              //same here jsut for the register path
    { path: 'dashboard', component: Dashboard },
    { path: 'group-create', component: GroupCreate},
    { path: '', redirectTo: 'login', pathMatch: 'full' },   //if you visit localhost directly you will automatically be redirected to /login. only works when path is completely emply
    { path: '**', redirectTo: 'login' },                    //** is a wildcard matching anything else that is not patht i have defined
];
