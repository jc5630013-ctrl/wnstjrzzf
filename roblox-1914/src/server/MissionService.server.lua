local RS = game:GetService("ReplicatedStorage")
local Players = game:GetService("Players")
local Missions = require(RS.Shared.Missions)

local remote = Instance.new("RemoteEvent"); remote.Name = "MissionUpdate"; remote.Parent = RS
local state = {} -- [player] = {m=missionIndex, o=objectiveIndex, t=defendStart}

local function push(p)
	local s = state[p]
	local m = s and Missions[s.m]
	if not m then remote:FireClient(p, { done = true }); return end
	local o = m.objectives[s.o]
	remote:FireClient(p, { title = m.title, text = o.text, pos = o.pos, type = o.type,
		seconds = o.seconds, briefing = s.o == 1 and m.briefing or nil })
end

local function advance(p)
	local s = state[p]; if not s then return end
	s.o += 1; s.t = nil
	if s.o > #Missions[s.m].objectives then s.m += 1; s.o = 1 end
	push(p)
end

-- 상호작용 지점은 목표 위치에 ProximityPrompt 생성
local function spawnPrompt(m, o)
	local part = Instance.new("Part"); part.Anchored = true; part.Transparency = 1; part.CanCollide = false
	local ray = workspace:Raycast(o.pos + Vector3.new(0, 300, 0), Vector3.new(0, -600, 0))
	part.Position = (ray and ray.Position or o.pos) + Vector3.new(0, 3, 0); part.Parent = workspace
	local pp = Instance.new("ProximityPrompt"); pp.ActionText = o.prompt; pp.MaxActivationDistance = o.radius; pp.Parent = part
	pp.Triggered:Connect(function(p)
		local s = state[p]
		if s and Missions[s.m] == m and m.objectives[s.o] == o then advance(p) end
	end)
end
for _, m in Missions do for _, o in m.objectives do if o.type == "Interact" then spawnPrompt(m, o) end end end

Players.PlayerAdded:Connect(function(p)
	state[p] = { m = 1, o = 1 }
	p.CharacterAdded:Connect(function(c)
		task.wait(1) -- 지형 생성 후 스폰 위치 보정
		local ray = workspace:Raycast(Vector3.new(-200, 300, -100), Vector3.new(0, -600, 0))
		if ray then c:PivotTo(CFrame.new(ray.Position + Vector3.new(0, 5, 0))) end
		push(p)
	end)
end)
Players.PlayerRemoving:Connect(function(p) state[p] = nil end)

task.spawn(function()
	while true do
		task.wait(0.5)
		for p, s in state do
			local m = Missions[s.m]; local o = m and m.objectives[s.o]
			local hrp = p.Character and p.Character:FindFirstChild("HumanoidRootPart")
			if o and hrp then
				if o.type == "Goto" then
					local d = Vector3.new(hrp.Position.X - o.pos.X, 0, hrp.Position.Z - o.pos.Z).Magnitude
					if d <= o.radius then advance(p) end
				elseif o.type == "Defend" then
					s.t = s.t or os.clock()
					if os.clock() - s.t >= o.seconds then advance(p) end
				end
			end
		end
	end
end)
