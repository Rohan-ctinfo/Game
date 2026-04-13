import { useEffect, useRef, useCallback } from 'react';
import { AUTO, Scale, Game as PhaserGame } from 'phaser';
import LudoScene from './scenes/LudoScene';

const BOARD_SIZE = 600;
const CANVAS_WIDTH = BOARD_SIZE + 80;
const CANVAS_HEIGHT = BOARD_SIZE;

export default function PhaserLudoBoard({ ludoPlayers, movableTokenIds, onTokenClick, canSelectTokens, myUserId, diceValue }) {
  const containerRef = useRef(null);
  const gameRef = useRef(null);
  const storeDataRef = useRef({
    ludoPlayers: [],
    movableTokenIds: [],
    diceValue: 0,
    myUserId: '',
    canSelectTokens: false
  });

  // Keep store data ref in sync
  useEffect(() => {
    storeDataRef.current = {
      ludoPlayers,
      movableTokenIds,
      diceValue,
      myUserId,
      canSelectTokens
    };
  }, [ludoPlayers, movableTokenIds, diceValue, myUserId, canSelectTokens]);

  const getStoreData = useCallback(() => storeDataRef.current, []);

  useEffect(() => {
    if (!containerRef.current || gameRef.current) return;

    const config = {
      type: AUTO,
      width: CANVAS_WIDTH,
      height: CANVAS_HEIGHT,
      parent: containerRef.current,
      backgroundColor: '#ffffff',
      scene: [LudoScene],
      scale: {
        mode: Scale.FIT,
        autoCenter: Scale.CENTER_HORIZONTALLY
      },
      render: {
        antialias: true,
        pixelArt: false
      },
      audio: {
        noAudio: true
      }
    };

    const game = new PhaserGame(config);
    gameRef.current = game;

    game.scene.start('LudoScene', {
      callbacks: {
        onTokenClick: (tokenId) => {
          if (onTokenClick) onTokenClick(tokenId);
        }
      },
      storeRef: getStoreData
    });

    return () => {
      if (gameRef.current) {
        gameRef.current.destroy(true);
        gameRef.current = null;
      }
    };
  }, [getStoreData, onTokenClick]);

  return (
    <div className="phaser-ludo-container" ref={containerRef} />
  );
}
