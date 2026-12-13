-- 서부전선 풍경: 완만한 농경지 + 진흙 + 강 + 참호선 + 포탄 구덩이 + 숲
local Terrain = workspace.Terrain
local SIZE, STEP = 1024, 8
local SEED = 1914
local HALF = SIZE / 2

local function height(x, z)
	local h = math.noise(x / 180, z / 180, SEED) * 22
	h += math.noise(x / 60, z / 60, SEED + 7) * 5
	return 8 + h
end
-- 강: 사인 곡선을 따라 흐름
local function riverDist(x, z)
	local cx = math.sin(z / 140) * 90 + 220
	return math.abs(x - cx)
end
-- 참호선: z=100 부근 지그재그
local function trenchDist(x, z)
	local cz = 100 + math.sin(x / 40) * 10
	return math.abs(z - cz)
end

local craters = {}
local rng = Random.new(SEED)
for _ = 1, 140 do
	table.insert(craters, { x = rng:NextNumber(-HALF, HALF), z = rng:NextNumber(0, 260), r = rng:NextNumber(6, 14) })
end

local function craterDepth(x, z)
	local d = 0
	for _, c in craters do
		local dist = math.sqrt((x - c.x) ^ 2 + (z - c.z) ^ 2)
		if dist < c.r then d = math.max(d, (1 - dist / c.r) * 5) end
	end
	return d
end

Terrain:Clear()
local count = 0
for x = -HALF, HALF - STEP, STEP do
	for z = -HALF, HALF - STEP, STEP do
		local h = height(x, z)
		local mat = Enum.Material.Grass
		local near = z > -20 and z < 280 -- 전선 지대는 진흙으로 황폐
		if near then mat = Enum.Material.Mud end
		local cd = craterDepth(x, z)
		h -= cd
		if cd > 0 then mat = Enum.Material.Mud end
		local td = trenchDist(x, z)
		if td < 5 then h -= 6 - td; mat = Enum.Material.Ground end
		local rd = riverDist(x, z)
		if rd < 22 then h = math.min(h, 4 - (22 - rd) * 0.15); mat = Enum.Material.Sand end
		if math.noise(x / 90, z / 90, SEED + 3) > 0.35 and not near and rd > 40 then
			mat = Enum.Material.LeafyGrass
		end
		h = math.max(h, 1)
		Terrain:FillBlock(CFrame.new(x, h / 2 - 10, z), Vector3.new(STEP, h + 20, STEP), mat)
		if rd < 22 then
			Terrain:FillBlock(CFrame.new(x, 2.5, z), Vector3.new(STEP, 5, STEP), Enum.Material.Water)
		end
		count += 1
		if count % 400 == 0 then task.wait() end
	end
end

-- 나무(숲 지대) + 철조망 기둥 간단 배치
local folder = Instance.new("Folder", workspace); folder.Name = "Props"
for _ = 1, 220 do
	local x, z = rng:NextNumber(-HALF, HALF), rng:NextNumber(-HALF, -40)
	if math.noise(x / 90, z / 90, SEED + 3) > 0.2 and riverDist(x, z) > 40 then
		local ray = workspace:Raycast(Vector3.new(x, 200, z), Vector3.new(0, -400, 0))
		if ray then
			local t = Instance.new("Part"); t.Anchored = true; t.Size = Vector3.new(2, 18, 2)
			t.Color = Color3.fromRGB(80, 60, 40); t.Material = Enum.Material.Wood
			t.Position = ray.Position + Vector3.new(0, 9, 0); t.Parent = folder
			local l = Instance.new("Part"); l.Anchored = true; l.Shape = Enum.PartType.Ball
			l.Size = Vector3.new(12, 12, 12); l.Color = Color3.fromRGB(70, 90, 50); l.Material = Enum.Material.Grass
			l.Position = ray.Position + Vector3.new(0, 20, 0); l.Parent = folder
		end
	end
end
for x = -HALF, HALF, 6 do
	local z = 140 + math.sin(x / 40) * 10
	local ray = workspace:Raycast(Vector3.new(x, 200, z), Vector3.new(0, -400, 0))
	if ray then
		local p = Instance.new("Part"); p.Anchored = true; p.Size = Vector3.new(0.4, 4, 0.4)
		p.Color = Color3.fromRGB(60, 50, 45); p.Position = ray.Position + Vector3.new(0, 2, 0); p.Parent = folder
	end
end
print("[TerrainGen] 완료")
