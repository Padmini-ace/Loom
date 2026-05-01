#include <iostream>
#include <fstream>
#include <string>
#include <ctime>
#include <iomanip>

// Real C++ diagnostic script reading from Linux /proc filesystem
int main() {
    std::cout << "--- NATIVE SYSTEM DIAGNOSTICS (C++) ---" << std::endl;
    
    // 1. Get Uptime
    std::ifstream uptimeFile("/proc/uptime");
    double uptimeSeconds = 0;
    if (uptimeFile.is_open()) {
        uptimeFile >> uptimeSeconds;
        int hours = (int)uptimeSeconds / 3600;
        int minutes = ((int)uptimeSeconds % 3600) / 60;
        int seconds = (int)uptimeSeconds % 60;
        std::cout << "Uptime: " << hours << "h " << minutes << "m " << seconds << "s" << std::endl;
    } else {
        std::cout << "Uptime: UNKNOWN (Proc access denied)" << std::endl;
    }

    // 2. Get Memory Info
    std::ifstream meminfoFile("/proc/meminfo");
    long memTotal = 0, memAvailable = 0;
    std::string label;
    if (meminfoFile.is_open()) {
        std::string line;
        while (std::getline(meminfoFile, line)) {
            if (line.find("MemTotal:") == 0) {
                std::sscanf(line.c_str(), "MemTotal: %ld kB", &memTotal);
            } else if (line.find("MemAvailable:") == 0) {
                std::sscanf(line.c_str(), "MemAvailable: %ld kB", &memAvailable);
            }
        }
        double usedGB = (double)(memTotal - memAvailable) / 1024 / 1024;
        double totalGB = (double)memTotal / 1024 / 1024;
        std::cout << "Memory: " << std::fixed << std::setprecision(2) << usedGB << " GB / " << totalGB << " GB" << std::endl;
    } else {
        std::cout << "Memory: UNKNOWN (Proc access denied)" << std::endl;
    }

    // 3. Current Time
    std::time_t result = std::time(nullptr);
    std::cout << "Kernel Clock: " << std::asctime(std::localtime(&result));
    std::cout << "Status: OPERATIONAL" << std::endl;
    
    return 0;
}
