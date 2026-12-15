#pragma once
#include "location.h"
#include "sign.h"
struct Instance{
 V p;unsigned rgb;
 V scale;float yaw;
};
struct Stand{Mesh model;std::vector<Instance> trees;};
#include "plants.h"
#include "city.h"
