"use client"

import type React from "react"

import { useState, useEffect, useRef, useCallback, memo } from "react"

interface Position {
  x: number
  y: number
}

type Direction = "LEFT" | "RIGHT" | "UP" | "DOWN" | null

const SnakeGame = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const gameRef = useRef<NodeJS.Timeout | null>(null)
  const touchStartRef = useRef<{ x: number; y: number } | null>(null)

  const [score, setScore] = useState(0)
  const [highScore, setHighScore] = useState(() => {
    if (typeof window !== "undefined") {
      return Number.parseInt(localStorage.getItem("snakeHighScore") || "0")
    }
    return 0
  })
  const [paused, setPaused] = useState(false)
  const [gameOver, setGameOver] = useState(false)
  const [snake, setSnake] = useState<Position[]>([{ x: 200, y: 200 }])
  const [food, setFood] = useState<Position>({ x: 100, y: 100 })
  const [direction, setDirection] = useState<Direction>(null)
  const [gameStarted, setGameStarted] = useState(false)

  const BOX_SIZE = 20
  const CANVAS_SIZE = 400
  const GAME_SPEED = 80

  // Generate random food position
  const generateFood = useCallback((): Position => {
    const max = CANVAS_SIZE / BOX_SIZE - 1
    return {
      x: Math.floor(Math.random() * max) * BOX_SIZE,
      y: Math.floor(Math.random() * max) * BOX_SIZE,
    }
  }, [])

  // Check collision with walls
  const checkWallCollision = useCallback((head: Position): Position => {
    let newX = head.x
    let newY = head.y

    // Wrap around walls instead of game over
    if (head.x < 0) newX = CANVAS_SIZE - BOX_SIZE
    if (head.x >= CANVAS_SIZE) newX = 0
    if (head.y < 0) newY = CANVAS_SIZE - BOX_SIZE
    if (head.y >= CANVAS_SIZE) newY = 0

    return { x: newX, y: newY }
  }, [])

  // Check collision with self
  const checkSelfCollision = useCallback((head: Position, body: Position[]): boolean => {
    return body.some((segment) => segment.x === head.x && segment.y === head.y)
  }, [])

  // Game over handler
  const handleGameOver = useCallback(() => {
    if (gameRef.current) {
      clearInterval(gameRef.current)
      gameRef.current = null
    }
    setGameOver(true)
    setGameStarted(false)

    if (score > highScore) {
      setHighScore(score)
      if (typeof window !== "undefined") {
        localStorage.setItem("snakeHighScore", score.toString())
      }
    }
  }, [score, highScore])

  // Main game loop
  const gameLoop = useCallback(() => {
    if (paused || gameOver || !direction) return

    setSnake((currentSnake) => {
      const head = currentSnake[0]
      let newHead: Position

      // Calculate new head position
      switch (direction) {
        case "LEFT":
          newHead = { x: head.x - BOX_SIZE, y: head.y }
          break
        case "RIGHT":
          newHead = { x: head.x + BOX_SIZE, y: head.y }
          break
        case "UP":
          newHead = { x: head.x, y: head.y - BOX_SIZE }
          break
        case "DOWN":
          newHead = { x: head.x, y: head.y + BOX_SIZE }
          break
        default:
          return currentSnake
      }

      newHead = checkWallCollision(newHead)

      // Check self collision only
      if (checkSelfCollision(newHead, currentSnake)) {
        handleGameOver()
        return currentSnake
      }

      const newSnake = [newHead, ...currentSnake]

      // Check if food is eaten
      if (newHead.x === food.x && newHead.y === food.y) {
        setScore((prev) => prev + 1)
        setFood(generateFood())
        return newSnake // Don't remove tail (snake grows)
      }

      // Remove tail if no food eaten
      return newSnake.slice(0, -1)
    })
  }, [direction, paused, gameOver, food, checkWallCollision, checkSelfCollision, handleGameOver, generateFood])

  // Draw game
  const draw = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext("2d")
    if (!ctx) return

    // Clear canvas with gradient background
    const gradient = ctx.createLinearGradient(0, 0, CANVAS_SIZE, CANVAS_SIZE)
    gradient.addColorStop(0, "#0f0f23")
    gradient.addColorStop(0.5, "#1a1a2e")
    gradient.addColorStop(1, "#16213e")
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE)

    // Draw subtle grid
    ctx.strokeStyle = "#ffffff08"
    ctx.lineWidth = 0.5
    for (let i = 0; i <= CANVAS_SIZE; i += BOX_SIZE) {
      ctx.beginPath()
      ctx.moveTo(i, 0)
      ctx.lineTo(i, CANVAS_SIZE)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(0, i)
      ctx.lineTo(CANVAS_SIZE, i)
      ctx.stroke()
    }

    // Draw food with pulsing glow effect
    const time = Date.now() * 0.005
    const pulseSize = Math.sin(time) * 2 + BOX_SIZE / 2.2
    ctx.shadowColor = "#ff6b6b"
    ctx.shadowBlur = 20 + Math.sin(time) * 5
    ctx.fillStyle = "#ff4757"
    ctx.beginPath()
    ctx.arc(food.x + BOX_SIZE / 2, food.y + BOX_SIZE / 2, pulseSize, 0, Math.PI * 2)
    ctx.fill()
    ctx.shadowBlur = 0

    snake.forEach((segment, index) => {
      const radius = BOX_SIZE / 2.2
      const centerX = segment.x + BOX_SIZE / 2
      const centerY = segment.y + BOX_SIZE / 2

      if (index === 0) {
        // Head with special styling and eyes
        ctx.shadowColor = "#00d2d3"
        ctx.shadowBlur = 15

        // Head gradient
        const headGradient = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, radius)
        headGradient.addColorStop(0, "#00d2d3")
        headGradient.addColorStop(1, "#01a3a4")
        ctx.fillStyle = headGradient

        ctx.beginPath()
        ctx.arc(centerX, centerY, radius, 0, Math.PI * 2)
        ctx.fill()

        // Draw eyes
        ctx.shadowBlur = 0
        ctx.fillStyle = "#ffffff"
        const eyeSize = 3
        const eyeOffset = 5

        // Determine eye position based on direction
        let eyeX1 = centerX - eyeOffset
        let eyeY1 = centerY - eyeOffset
        let eyeX2 = centerX + eyeOffset
        let eyeY2 = centerY - eyeOffset

        if (direction === "DOWN") {
          eyeY1 = centerY + eyeOffset
          eyeY2 = centerY + eyeOffset
        } else if (direction === "LEFT") {
          eyeX1 = centerX - eyeOffset
          eyeY1 = centerY - eyeOffset
          eyeX2 = centerX - eyeOffset
          eyeY2 = centerY + eyeOffset
        } else if (direction === "RIGHT") {
          eyeX1 = centerX + eyeOffset
          eyeY1 = centerY - eyeOffset
          eyeX2 = centerX + eyeOffset
          eyeY2 = centerY + eyeOffset
        }

        ctx.beginPath()
        ctx.arc(eyeX1, eyeY1, eyeSize, 0, Math.PI * 2)
        ctx.fill()
        ctx.beginPath()
        ctx.arc(eyeX2, eyeY2, eyeSize, 0, Math.PI * 2)
        ctx.fill()
      } else {
        // Body segments with gradient and decreasing opacity
        ctx.shadowBlur = 8
        ctx.shadowColor = "#4ecdc4"

        const opacity = Math.max(0.4, 1 - index * 0.03)
        const bodyGradient = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, radius)
        bodyGradient.addColorStop(0, `rgba(78, 205, 196, ${opacity})`)
        bodyGradient.addColorStop(1, `rgba(45, 152, 145, ${opacity * 0.8})`)
        ctx.fillStyle = bodyGradient

        const segmentRadius = radius * (1 - index * 0.01)
        ctx.beginPath()
        ctx.arc(centerX, centerY, Math.max(segmentRadius, radius * 0.7), 0, Math.PI * 2)
        ctx.fill()
      }

      ctx.shadowBlur = 0
    })
  }, [snake, food, direction])

  // Keyboard controls
  const handleKeyPress = useCallback(
    (e: KeyboardEvent) => {
      if (!gameStarted && e.key === " ") {
        startGame()
        return
      }

      if (e.key === " ") {
        togglePause()
        return
      }

      const newDirection = (() => {
        switch (e.key) {
          case "ArrowLeft":
          case "a":
          case "A":
            return direction !== "RIGHT" ? "LEFT" : direction
          case "ArrowUp":
          case "w":
          case "W":
            return direction !== "DOWN" ? "UP" : direction
          case "ArrowRight":
          case "d":
          case "D":
            return direction !== "LEFT" ? "RIGHT" : direction
          case "ArrowDown":
          case "s":
          case "S":
            return direction !== "UP" ? "DOWN" : direction
          default:
            return direction
        }
      })()

      if (newDirection !== direction) {
        setDirection(newDirection)
      }
    },
    [direction, gameStarted],
  )

  // Touch controls
  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    const touch = e.touches[0]
    touchStartRef.current = { x: touch.clientX, y: touch.clientY }
  }, [])

  const handleTouchEnd = useCallback(
    (e: React.TouchEvent) => {
      if (!touchStartRef.current) return

      const touch = e.changedTouches[0]
      const deltaX = touch.clientX - touchStartRef.current.x
      const deltaY = touch.clientY - touchStartRef.current.y
      const minSwipeDistance = 30

      if (Math.abs(deltaX) < minSwipeDistance && Math.abs(deltaY) < minSwipeDistance) {
        if (!gameStarted) {
          startGame()
        } else {
          togglePause()
        }
        return
      }

      let newDirection: Direction = direction

      if (Math.abs(deltaX) > Math.abs(deltaY)) {
        // Horizontal swipe
        if (deltaX > 0 && direction !== "LEFT") {
          newDirection = "RIGHT"
        } else if (deltaX < 0 && direction !== "RIGHT") {
          newDirection = "LEFT"
        }
      } else {
        // Vertical swipe
        if (deltaY > 0 && direction !== "UP") {
          newDirection = "DOWN"
        } else if (deltaY < 0 && direction !== "DOWN") {
          newDirection = "UP"
        }
      }

      setDirection(newDirection)
      touchStartRef.current = null
    },
    [direction, gameStarted],
  )

  // Game controls
  const startGame = useCallback(() => {
    setGameStarted(true)
    setGameOver(false)
    setPaused(false)
    setScore(0)
    setSnake([{ x: 200, y: 200 }])
    setFood(generateFood())
    setDirection("RIGHT")
  }, [generateFood])

  const togglePause = useCallback(() => {
    if (gameStarted && !gameOver) {
      setPaused((prev) => !prev)
    }
  }, [gameStarted, gameOver])

  const restartGame = useCallback(() => {
    if (gameRef.current) {
      clearInterval(gameRef.current)
      gameRef.current = null
    }
    startGame()
  }, [startGame])

  // Effects
  useEffect(() => {
    document.addEventListener("keydown", handleKeyPress)
    return () => document.removeEventListener("keydown", handleKeyPress)
  }, [handleKeyPress])

  useEffect(() => {
    if (gameStarted && !paused && !gameOver) {
      gameRef.current = setInterval(gameLoop, GAME_SPEED)
    } else if (gameRef.current) {
      clearInterval(gameRef.current)
      gameRef.current = null
    }

    return () => {
      if (gameRef.current) {
        clearInterval(gameRef.current)
        gameRef.current = null
      }
    }
  }, [gameLoop, gameStarted, paused, gameOver])

  useEffect(() => {
    draw()
  }, [draw])

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 text-white p-4">
      {/* Header */}
      <div className="text-center mb-6">
        <h1 className="text-4xl md:text-5xl font-bold mb-2 bg-gradient-to-r from-cyan-400 to-purple-400 bg-clip-text text-transparent">
          🐍 Snake Game
        </h1>
        <div className="flex flex-col sm:flex-row gap-4 sm:gap-8 text-lg font-semibold">
          <div className="bg-white/10 backdrop-blur-sm rounded-lg px-4 py-2">
            Score: <span className="text-cyan-400">{score}</span>
          </div>
          <div className="bg-white/10 backdrop-blur-sm rounded-lg px-4 py-2">
            High Score: <span className="text-purple-400">{highScore}</span>
          </div>
        </div>
      </div>

      {/* Game Canvas */}
      <div className="relative mb-6">
        <canvas
          ref={canvasRef}
          width={CANVAS_SIZE}
          height={CANVAS_SIZE}
          className="border-2 border-white/20 rounded-xl shadow-2xl bg-gradient-to-br from-slate-800 to-slate-900 max-w-full h-auto"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          style={{ touchAction: "none" }}
        />

        {/* Game Status Overlay */}
        {!gameStarted && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/50 backdrop-blur-sm rounded-xl">
            <div className="text-center">
              <div className="text-2xl mb-4">🎮</div>
              <div className="text-xl font-bold mb-2">Ready to Play?</div>
              <div className="text-sm opacity-75">Press SPACE or tap to start</div>
              <div className="text-xs opacity-60 mt-2">Walls wrap around - no game over!</div>
            </div>
          </div>
        )}

        {paused && gameStarted && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/50 backdrop-blur-sm rounded-xl">
            <div className="text-center">
              <div className="text-2xl mb-4">⏸️</div>
              <div className="text-xl font-bold mb-2">Paused</div>
              <div className="text-sm opacity-75">Press SPACE or tap to resume</div>
            </div>
          </div>
        )}

        {gameOver && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/70 backdrop-blur-sm rounded-xl">
            <div className="text-center">
              <div className="text-3xl mb-4">💀</div>
              <div className="text-xl font-bold mb-2">Game Over!</div>
              <div className="text-lg mb-4">
                Final Score: <span className="text-cyan-400">{score}</span>
              </div>
              {score === highScore && score > 0 && (
                <div className="text-sm text-purple-400 mb-4">🎉 New High Score!</div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="flex flex-wrap gap-3 justify-center mb-6">
        <button
          onClick={restartGame}
          className="px-6 py-3 bg-gradient-to-r from-red-500 to-red-600 hover:from-red-600 hover:to-red-700 rounded-lg font-bold transition-all duration-200 transform hover:scale-105 shadow-lg"
        >
          🔄 Restart
        </button>
        <button
          onClick={togglePause}
          disabled={!gameStarted || gameOver}
          className="px-6 py-3 bg-gradient-to-r from-yellow-500 to-yellow-600 hover:from-yellow-600 hover:to-yellow-700 rounded-lg font-bold transition-all duration-200 transform hover:scale-105 shadow-lg disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
        >
          {paused ? "▶️ Resume" : "⏸️ Pause"}
        </button>
      </div>

      {/* Instructions */}
      <div className="text-center text-sm opacity-75 max-w-md">
        <div className="mb-2">
          <strong>Desktop:</strong> Use arrow keys or WASD to move, SPACE to pause
        </div>
        <div className="mb-2">
          <strong>Mobile:</strong> Swipe to move, tap to pause/start
        </div>
        <div className="text-xs opacity-60">
          <strong>New:</strong> Walls wrap around - only avoid hitting yourself!
        </div>
          <div className="text-xss opacity-60">
          <strong>Powered by </strong>Shohrux
        </div>
      </div>
    </div>
  )
}

export default memo(SnakeGame)
