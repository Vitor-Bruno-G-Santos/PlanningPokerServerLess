import { createRouter, createWebHistory } from 'vue-router';
import LobbyPage from '@/pages/LobbyPage.vue';
import PokerRoomPage from '@/pages/PokerRoomPage.vue';

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/',
      name: 'lobby',
      component: LobbyPage,
    },
    {
      path: '/room/:roomId([a-zA-Z0-9_-]+)',
      name: 'room',
      component: PokerRoomPage,
    },
    {
      path: '/room',
      redirect: { name: 'lobby' },
    },
    {
      path: '/:pathMatch(.*)*',
      redirect: { name: 'lobby' },
    },
  ],
});

export default router;
