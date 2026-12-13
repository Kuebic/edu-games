:root {
  background: #eef6ff;
}

#app {
  height: 100%;
}

.sky {
  display: flex;
  flex-wrap: wrap;
  align-content: center;
  justify-content: center;
  gap: 12px;
  background: #365a9c;
  border-radius: 24px;
}

.sky::before {
  display: none;
}

.star {
  font-size: clamp(54px, 18vmin, 96px);
  line-height: 1;
  color: white;
}

.star:disabled {
  color: #ffd23f;
}
