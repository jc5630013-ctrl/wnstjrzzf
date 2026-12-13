local RS = game:GetService("ReplicatedStorage")
local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local player = Players.LocalPlayer
local remote = RS:WaitForChild("MissionUpdate")

local gui = Instance.new("ScreenGui"); gui.ResetOnSpawn = false; gui.Parent = player:WaitForChild("PlayerGui")
local function label(y, size, bold)
	local l = Instance.new("TextLabel"); l.BackgroundTransparency = 1; l.Size = UDim2.new(0, 420, 0, size + 4)
	l.Position = UDim2.new(0, 24, 0, y); l.TextXAlignment = Enum.TextXAlignment.Left
	l.Font = bold and Enum.Font.GothamBold or Enum.Font.Gotham; l.TextSize = size
	l.TextColor3 = Color3.fromRGB(235, 225, 200); l.TextStrokeTransparency = 0.3; l.Parent = gui
	return l
end
local title, obj, brief = label(24, 22, true), label(52, 18), label(80, 14)
local current

remote.OnClientEvent:Connect(function(d)
	if d.done then current = nil; title.Text = "임무 완료"; obj.Text = ""; brief.Text = ""; return end
	current = d; title.Text = d.title; obj.Text = "▸ " .. d.text
	if d.briefing then brief.Text = d.briefing; task.delay(8, function() if brief.Text == d.briefing then brief.Text = "" end end) end
end)

-- 목표 거리 표시
RunService.RenderStepped:Connect(function()
	local hrp = player.Character and player.Character:FindFirstChild("HumanoidRootPart")
	if current and current.pos and hrp then
		local d = Vector3.new(hrp.Position.X - current.pos.X, 0, hrp.Position.Z - current.pos.Z).Magnitude
		obj.Text = ("▸ %s  (%dm)"):format(current.text, d)
	end
end)
